import { FolderTree } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { navigate, useFileParam } from "@/lib/router";
import { FileDetail } from "./FileDetail";

export function FileSheet({ suppress }: { suppress: boolean }) {
  const { file, openFile } = useFileParam();
  const open = !!file && !suppress;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && openFile(null)}>
      <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-2xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        <SheetTitle className="sr-only">{file}</SheetTitle>
        <SheetDescription className="sr-only">What this file does and how it connects to the app</SheetDescription>
        <ScrollArea className="flex-1">
          <div className="p-6 pt-10">{file && <FileDetail path={file} compact />}</div>
        </ScrollArea>
        <div className="flex justify-end border-t p-3">
          <Button variant="outline" size="sm" onClick={() => file && navigate("files", file)}>
            <FolderTree className="h-4 w-4" /> Show in file explorer
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
