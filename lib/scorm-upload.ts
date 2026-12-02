import { Unzip, UnzipInflate } from "fflate";

import {
  SCORM_MAX_FILES,
  SCORM_MAX_UNCOMPRESSED_BYTES,
  SCORM_MAX_ZIP_BYTES,
  SCORM_SIGN_BATCH,
  scormPackagePath,
} from "@/lib/lesson-files";

const UPLOAD_CONCURRENCY = 8;
const CHUNK_BYTES = 256 * 1024;
const MAX_ZIP_RECORDS = 10_000;

export type ScormSignedUpload = {
  path: string;
  url: string;
  contentType: string;
};

type ScormSignResult = { uploads: ScormSignedUpload[] } | { error: string };

type ZipEntry = {
  path: string;
  uncompressedSize: number;
};

export async function uploadScormPackage(
  file: File,
  signPaths: (paths: string[]) => Promise<ScormSignResult>,
  onProgress: (done: number, total: number) => void,
) {
  if (!file.name.toLowerCase().endsWith(".zip")) {
    throw new Error("Choose a .zip SCORM package.");
  }

  if (file.size > SCORM_MAX_ZIP_BYTES) {
    throw new Error("Choose a SCORM zip under 300 MB.");
  }

  const entries = await listScormEntries(file);
  const paths = entries.map((entry) => entry.path);
  onProgress(0, paths.length);
  const signed = await signUploads(paths, signPaths);
  let done = 0;

  await streamScormEntries(file, paths, async (path, bytes) => {
    const upload = signed.get(path);

    if (!upload) {
      throw new Error("The SCORM package could not be opened.");
    }

    await putBytes(upload.url, bytes, upload.contentType);
    done += 1;
    onProgress(done, paths.length);
  });

  return paths;
}

async function signUploads(paths: string[], signPaths: (paths: string[]) => Promise<ScormSignResult>) {
  const signed = new Map<string, ScormSignedUpload>();

  for (let index = 0; index < paths.length; index += SCORM_SIGN_BATCH) {
    const batch = paths.slice(index, index + SCORM_SIGN_BATCH);
    const result = await signPaths(batch);

    if ("error" in result) {
      throw new Error(result.error);
    }

    if (result.uploads.length !== batch.length) {
      throw new Error("The SCORM package could not be prepared.");
    }

    for (const upload of result.uploads) {
      if (!batch.includes(upload.path) || signed.has(upload.path)) {
        throw new Error("The SCORM package could not be prepared.");
      }

      signed.set(upload.path, upload);
    }
  }

  return signed;
}

async function listScormEntries(file: File) {
  const tailSize = Math.min(file.size, 22 + 65535);
  const tail = await readRange(file, file.size - tailSize, tailSize);
  const eocd = findEocd(tail);

  if (eocd < 0) {
    throw new Error("The SCORM package could not be opened.");
  }

  let entryCount = readU16(tail, eocd + 10);
  let directorySize = readU32(tail, eocd + 12);
  let directoryOffset = readU32(tail, eocd + 16);
  const zip64 = entryCount === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff;

  if (zip64) {
    const located = await readZip64(file, tail, eocd);
    entryCount = located.entryCount;
    directorySize = located.directorySize;
    directoryOffset = located.directoryOffset;
  }

  const disk = readU16(tail, eocd + 4);
  const directoryDisk = readU16(tail, eocd + 6);

  if (
    (!zip64 && (disk !== 0 || directoryDisk !== 0)) ||
    entryCount > MAX_ZIP_RECORDS ||
    directorySize > 16 * 1024 * 1024 ||
    directoryOffset + directorySize > file.size
  ) {
    throw new Error("The SCORM package could not be opened.");
  }

  const directory = await readRange(file, directoryOffset, directorySize);
  return packageEntries(directory, entryCount, zip64);
}

async function readZip64(file: File, tail: Uint8Array, eocd: number) {
  const locator = eocd - 20;

  if (locator < 0 || readU32(tail, locator) !== 0x07064b50) {
    throw new Error("The SCORM package could not be opened.");
  }

  const recordOffset = readU64(tail, locator + 8);

  if (recordOffset > file.size - 56) {
    throw new Error("The SCORM package could not be opened.");
  }

  const record = await readRange(file, recordOffset, 56);

  if (readU32(record, 0) !== 0x06064b50) {
    throw new Error("The SCORM package could not be opened.");
  }

  return {
    entryCount: readU64(record, 32),
    directorySize: readU64(record, 40),
    directoryOffset: readU64(record, 48),
  };
}

function packageEntries(directory: Uint8Array, entryCount: number, zip64: boolean) {
  const entries: ZipEntry[] = [];
  const seen = new Set<string>();
  let offset = 0;
  let records = 0;
  let uncompressed = 0;
  let hasManifest = false;

  while (records < entryCount) {
    if (offset + 46 > directory.length || readU32(directory, offset) !== 0x02014b50) {
      throw new Error("The SCORM package could not be opened.");
    }

    const flags = readU16(directory, offset + 8);
    const method = readU16(directory, offset + 10);
    const compressedSize = readU32(directory, offset + 20);
    let uncompressedSize = readU32(directory, offset + 24);
    const nameLength = readU16(directory, offset + 28);
    const extraLength = readU16(directory, offset + 30);
    const commentLength = readU16(directory, offset + 32);
    const nameStart = offset + 46;
    const extraStart = nameStart + nameLength;
    const next = extraStart + extraLength + commentLength;

    if (next > directory.length) {
      throw new Error("The SCORM package could not be opened.");
    }

    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      readU32(directory, offset + 42) === 0xffffffff
    ) {
      uncompressedSize = zip64Sizes(
        directory,
        extraStart,
        extraLength,
        compressedSize,
        uncompressedSize,
        zip64,
      ).uncompressedSize;
    }

    const name = decodeName(directory.subarray(nameStart, extraStart), (flags & 0x800) !== 0);
    offset = next;
    records += 1;

    if (name.endsWith("/")) {
      continue;
    }

    if ((flags & 1) !== 0 || uncompressedSize > SCORM_MAX_UNCOMPRESSED_BYTES) {
      throw new Error("The SCORM package could not be opened.");
    }

    uncompressed += uncompressedSize;

    if (uncompressed > SCORM_MAX_UNCOMPRESSED_BYTES) {
      throw new Error("The SCORM package is too large.");
    }

    const path = scormPackagePath(name);

    if (!path) {
      continue;
    }

    if (method !== 0 && method !== 8) {
      throw new Error("The SCORM package could not be opened.");
    }

    if (seen.has(path)) {
      throw new Error("That file path is not allowed.");
    }

    seen.add(path);
    entries.push({ path, uncompressedSize });

    if (path.split("/").pop()?.toLowerCase() === "imsmanifest.xml") {
      hasManifest = true;
    }

    if (entries.length > SCORM_MAX_FILES) {
      throw new Error("The SCORM package has too many files.");
    }
  }

  if (!hasManifest) {
    throw new Error("The SCORM package has no manifest.");
  }

  if (entries.length === 0) {
    throw new Error("The SCORM package has no manifest.");
  }

  return entries;
}

function zip64Sizes(
  directory: Uint8Array,
  extraStart: number,
  extraLength: number,
  compressedSize: number,
  uncompressedSize: number,
  zip64: boolean,
) {
  if (!zip64) {
    throw new Error("The SCORM package could not be opened.");
  }

  const end = extraStart + extraLength;
  let cursor = extraStart;
  const needUncompressed = uncompressedSize === 0xffffffff;
  const needCompressed = compressedSize === 0xffffffff;

  while (cursor + 4 <= end) {
    const id = readU16(directory, cursor);
    const size = readU16(directory, cursor + 2);
    const data = cursor + 4;

    if (data + size > end) {
      throw new Error("The SCORM package could not be opened.");
    }

    if (id === 1) {
      let readAt = data;

      if (needUncompressed) {
        uncompressedSize = readU64(directory, readAt);
        readAt += 8;
      }

      if (needCompressed) {
        compressedSize = readU64(directory, readAt);
      }

      return { compressedSize, uncompressedSize };
    }

    cursor = data + size;
  }

  throw new Error("The SCORM package could not be opened.");
}

async function streamScormEntries(
  file: File,
  expected: string[],
  onFile: (path: string, bytes: Uint8Array) => Promise<void>,
) {
  const expectedSet = new Set(expected);
  const found = new Set<string>();
  const queue: { path: string; bytes: Uint8Array }[] = [];
  let waiting: (() => void) | null = null;
  let inflight = 0;
  let failed: Error | null = null;
  let produced = 0;

  const unzipper = new Unzip();
  unzipper.register(UnzipInflate);
  unzipper.onfile = (entry) => {
    const path = scormPackagePath(entry.name);
    const chunks: Uint8Array[] = [];
    let size = 0;

    entry.ondata = (error, data, final) => {
      if (failed) {
        return;
      }

      if (error) {
        failed = new Error("The SCORM package could not be opened.");
        waiting?.();
        return;
      }

      if (data?.length) {
        produced += data.length;

        if (produced > SCORM_MAX_UNCOMPRESSED_BYTES) {
          failed = new Error("The SCORM package is too large.");
          waiting?.();
          return;
        }

        if (path) {
          chunks.push(data);
          size += data.length;
        }
      }

      if (!final || !path) {
        return;
      }

      if (!expectedSet.has(path) || found.has(path)) {
        failed = new Error("The SCORM package could not be opened.");
        waiting?.();
        return;
      }

      found.add(path);
      queue.push({ path, bytes: joinChunks(chunks, size) });
      pump();
    };

    try {
      entry.start();
    } catch {
      failed = new Error("The SCORM package could not be opened.");
      waiting?.();
    }
  };

  function pump() {
    while (inflight < UPLOAD_CONCURRENCY && queue.length > 0 && !failed) {
      const item = queue.shift();

      if (!item) {
        return;
      }

      inflight += 1;
      onFile(item.path, item.bytes)
        .then(() => {
          inflight -= 1;
          pump();
          waiting?.();
        })
        .catch((error: unknown) => {
          failed = error instanceof Error ? error : new Error("The file could not be uploaded.");
          inflight -= 1;
          waiting?.();
        });
    }
  }

  function waitUntil(ready: () => boolean) {
    pump();

    return new Promise<void>((resolve, reject) => {
      function check() {
        if (failed) {
          waiting = null;
          reject(failed);
          return;
        }

        if (ready()) {
          waiting = null;
          resolve();
          return;
        }

        waiting = check;
      }

      check();
    });
  }

  let position = 0;

  while (position < file.size) {
    await waitUntil(() => inflight + queue.length < UPLOAD_CONCURRENCY);
    const length = Math.min(CHUNK_BYTES, file.size - position);
    const chunk = await readRange(file, position, length);
    position += length;

    try {
      unzipper.push(chunk, position >= file.size);
    } catch {
      throw new Error("The SCORM package could not be opened.");
    }

    if (failed) {
      throw failed;
    }
  }

  await waitUntil(() => queue.length === 0 && inflight === 0);

  if (found.size !== expectedSet.size) {
    throw new Error("The SCORM package could not be opened.");
  }
}

function putBytes(url: string, bytes: Uint8Array, contentType: string) {
  return withRetries(() => sendBytes(url, bytes, contentType));
}

function withRetries(upload: () => Promise<void>) {
  return upload().catch(() => upload().catch(() => upload()));
}

function sendBytes(url: string, bytes: Uint8Array, contentType: string) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      reject(new Error("The file could not be uploaded."));
    };
    xhr.onerror = () => {
      reject(new Error("The file could not be uploaded."));
    };
    xhr.send(new Blob([bytes.slice()]));
  });
}

function joinChunks(chunks: Uint8Array[], size: number) {
  if (chunks.length === 1 && chunks[0]?.length === size) {
    return chunks[0];
  }

  const bytes = new Uint8Array(size);
  let offset = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }

  return bytes;
}

async function readRange(file: File, start: number, length: number) {
  if (length === 0) {
    return new Uint8Array();
  }

  if (start < 0 || length < 0 || start + length > file.size) {
    throw new Error("The SCORM package could not be opened.");
  }

  return new Uint8Array(await file.slice(start, start + length).arrayBuffer());
}

function findEocd(bytes: Uint8Array) {
  for (let index = bytes.length - 22; index >= 0; index -= 1) {
    if (readU32(bytes, index) !== 0x06054b50) {
      continue;
    }

    if (index + 22 + readU16(bytes, index + 20) === bytes.length) {
      return index;
    }
  }

  return -1;
}

function decodeName(bytes: Uint8Array, utf8: boolean) {
  if (utf8) {
    return new TextDecoder().decode(bytes);
  }

  let name = "";

  for (let index = 0; index < bytes.length; index += 16384) {
    name += String.fromCharCode.apply(null, Array.from(bytes.subarray(index, index + 16384)));
  }

  return name;
}

function readU16(bytes: Uint8Array, offset: number) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readU32(bytes: Uint8Array, offset: number) {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readU64(bytes: Uint8Array, offset: number) {
  const low = readU32(bytes, offset);
  const high = readU32(bytes, offset + 4);

  if (high > 0x1fffff) {
    throw new Error("The SCORM package could not be opened.");
  }

  return high * 0x100000000 + low;
}
