"use client"

import { useEffect, useState } from "react"

import { Spinner } from "@/components/ui/spinner"
import { attachScormApi, detachScormApi, restoreScormProgress } from "@/lib/scorm-api"
import type { ScormPackageVersion } from "@/lib/scorm-manifest"
import type { ScormProgressInput } from "@/zodschemas/scorm-progress-schema"

function scormSrc(lessonId: string, entryPoint: string) {
  const file = entryPoint
    .split("/")
    .filter((part) => part.length > 0)
    .map((part) => encodeURIComponent(part))
    .join("/")

  return `/api/scorm/${encodeURIComponent(lessonId)}/${file}`
}

export function ScormPlayer({
  lessonId,
  title,
  entryPoint,
  version,
  progress,
}: {
  lessonId: string
  title: string
  entryPoint: string
  version: ScormPackageVersion
  progress: ScormProgressInput | null
}) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const api = attachScormApi(version, lessonId)

    if (api && progress) {
      try {
        restoreScormProgress(api, version, progress)
      } catch {
        // The package can still open from the start.
      }
    }

    setReady(true)

    return () => {
      setReady(false)
      detachScormApi()
    }
  }, [lessonId, version, progress])

  if (!ready) {
    return (
      <div className="flex h-[60vh] min-h-64 w-full items-center justify-center rounded-2xl border border-border bg-card shadow-md sm:h-[70vh] sm:min-h-96">
        <Spinner />
      </div>
    )
  }

  return (
    <iframe
      title={title}
      src={scormSrc(lessonId, entryPoint)}
      className="h-[60vh] min-h-64 w-full rounded-2xl border border-border bg-card shadow-md sm:h-[70vh] sm:min-h-96"
    />
  )
}
