'use client'

import Link from 'next/link'
import { ArrowLeft, Download, FileSpreadsheet, Printer } from 'lucide-react'

/** Buttons above a printable document. Hidden when printing. */
export default function PrintBar({
  backHref,
  backLabel = 'Back',
  csvHref,
  fileName,
}: {
  backHref?: string
  backLabel?: string
  csvHref?: string
  fileName?: string
}) {
  const save = () => {
    // the browser's "Save as PDF" uses the page title as the file name
    const old = document.title
    if (fileName) document.title = fileName
    window.print()
    setTimeout(() => (document.title = old), 500)
  }
  return (
    <div className="print:hidden sticky top-0 z-10 border-b border-neutral-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-[860px] flex-wrap items-center gap-2 px-4 py-3">
        {backHref && (
          <Link href={backHref} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-neutral-600 hover:bg-neutral-100">
            <ArrowLeft size={15} /> {backLabel}
          </Link>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {csvHref && (
            <a href={csvHref} className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-700 hover:border-neutral-900">
              <FileSpreadsheet size={15} /> Excel (CSV)
            </a>
          )}
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-700 hover:border-neutral-900">
            <Printer size={15} /> Print
          </button>
          <button onClick={save} className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2541B] px-4 py-2 text-sm font-bold text-white hover:bg-[#D9430E]">
            <Download size={15} /> Download PDF
          </button>
        </div>
      </div>
      <p className="mx-auto max-w-[860px] px-4 pb-2 text-[11px] text-neutral-400">
        Download PDF → in the print window choose <b>“Save as PDF”</b> as the printer.
      </p>
    </div>
  )
}
