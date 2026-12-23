'use client'

// G3: the print action — the certificate page is print-optimized CSS, so
// "Save as PDF" in the browser dialog produces the PDF deliverable.
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function VerifyPrintButton() {
  return (
    <Button
      onClick={() => window.print()}
      className="h-9 gap-1.5 bg-sd-cobalt px-4 text-[12.5px] font-bold text-sd-base hover:bg-sd-cobalt-deep"
    >
      <Printer className="h-4 w-4" /> Print / Save as PDF
    </Button>
  )
}
