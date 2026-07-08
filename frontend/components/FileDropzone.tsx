"use client";

import { useCallback, useRef, useState } from "react";
import { UploadCloud, FileText, X } from "lucide-react";

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface FileDropzoneProps {
  onFileSelected: (file: File) => void;
  selectedFile: File | null;
  onClear: () => void;
  error: string | null;
}

export default function FileDropzone({
  onFileSelected,
  selectedFile,
  onClear,
  error,
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndSelect = useCallback(
    (file: File) => {
      setLocalError(null);
      const isCsv = file.name.toLowerCase().endsWith(".csv") || file.type === "text/csv";
      if (!isCsv) {
        setLocalError("Only .csv files are supported.");
        return;
      }
      if (file.size > MAX_SIZE_BYTES) {
        setLocalError("File exceeds the 5MB size limit.");
        return;
      }
      onFileSelected(file);
    },
    [onFileSelected]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) validateAndSelect(file);
    },
    [validateAndSelect]
  );

  const displayError = error || localError;

  if (selectedFile) {
    return (
      <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-5 py-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
            <FileText size={20} />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium text-neutral-900 dark:text-neutral-100">
              {selectedFile.name}
            </p>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </p>
          </div>
        </div>
        <button
          onClick={onClear}
          aria-label="Remove file"
          className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
        >
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
          isDragging
            ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
            : "border-neutral-300 bg-white hover:border-brand-400 hover:bg-brand-50/40 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:border-brand-500"
        }`}
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
          <UploadCloud size={26} />
        </div>
        <p className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Drop your CSV file here
        </p>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          or click to browse files
        </p>
        <span className="mt-4 inline-flex items-center rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
          Supported file: .csv (max 5MB)
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) validateAndSelect(file);
            e.target.value = "";
          }}
        />
      </div>
      {displayError && (
        <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">{displayError}</p>
      )}
    </div>
  );
}
