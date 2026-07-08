"use client";

import { useCallback, useMemo, useState } from "react";
import Papa from "papaparse";
import { Loader2, RotateCcw, ArrowRight, AlertTriangle } from "lucide-react";
import FileDropzone from "@/components/FileDropzone";
import DataTable from "@/components/DataTable";
import StepIndicator from "@/components/StepIndicator";
import StatCard from "@/components/StatCard";
import ThemeToggle from "@/components/ThemeToggle";
import { confirmImport } from "@/lib/api";
import { CRM_FIELDS } from "@/types/crm";
import type { ImportResult, RawCsvRow } from "@/types/crm";

type Stage = "upload" | "preview" | "importing" | "results";

export default function Home() {
  const [stage, setStage] = useState<Stage>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<RawCsvRow[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [resultTab, setResultTab] = useState<"imported" | "skipped">("imported");

  const stepNumber = useMemo(() => {
    switch (stage) {
      case "upload":
        return 1;
      case "preview":
        return 2;
      case "importing":
        return 3;
      case "results":
        return 4;
    }
  }, [stage]);

  const handleFileSelected = useCallback((selected: File) => {
    setParseError(null);
    setFile(selected);

    Papa.parse<RawCsvRow>(selected, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length && results.data.length === 0) {
          setParseError("Could not parse this CSV. Please check the file and try again.");
          return;
        }
        const headers = results.meta.fields || [];
        if (headers.length === 0) {
          setParseError("No column headers found in this CSV.");
          return;
        }
        setPreviewHeaders(headers);
        setPreviewRows(results.data);
        setStage("preview");
      },
      error: () => {
        setParseError("Could not parse this CSV. Please check the file and try again.");
      },
    });
  }, []);

  const handleClear = useCallback(() => {
    setFile(null);
    setPreviewHeaders([]);
    setPreviewRows([]);
    setParseError(null);
    setStage("upload");
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!file) return;
    setStage("importing");
    setImportError(null);
    try {
      const data = await confirmImport(file);
      setResult(data);
      setStage("results");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed. Please try again.");
      setStage("preview");
    }
  }, [file]);

  const handleStartOver = useCallback(() => {
    setFile(null);
    setPreviewHeaders([]);
    setPreviewRows([]);
    setResult(null);
    setImportError(null);
    setParseError(null);
    setStage("upload");
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-10 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            GrowEasy CSV Importer
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Upload any lead export. AI maps it into GrowEasy CRM format — no fixed column names required.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <div className="mb-10">
        <StepIndicator current={stepNumber} />
      </div>

      {stage === "upload" && (
        <section className="mx-auto max-w-2xl">
          <FileDropzone
            onFileSelected={handleFileSelected}
            selectedFile={file}
            onClear={handleClear}
            error={parseError}
          />
          <p className="mt-4 text-center text-xs text-neutral-400 dark:text-neutral-600">
            Works with Facebook Lead Ads, Google Ads, real estate CRM exports, sales reports, or
            any manually created spreadsheet.
          </p>
        </section>
      )}

      {stage === "preview" && (
        <section className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                Preview
              </h2>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                {previewRows.length} row{previewRows.length !== 1 ? "s" : ""} detected across{" "}
                {previewHeaders.length} column{previewHeaders.length !== 1 ? "s" : ""}. Nothing has
                been sent to AI yet.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <RotateCcw size={15} />
                Choose different file
              </button>
              <button
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600"
              >
                Confirm Import
                <ArrowRight size={15} />
              </button>
            </div>
          </div>

          {importError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{importError}</span>
            </div>
          )}

          <DataTable columns={previewHeaders} rows={previewRows} maxHeight="55vh" />
        </section>
      )}

      {stage === "importing" && (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white py-24 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <Loader2 className="mb-4 animate-spin text-brand-500" size={32} />
          <p className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            AI is mapping your leads…
          </p>
          <p className="mt-1 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
            Rows are being processed in batches. This can take a little while for larger files —
            please don&apos;t close this tab.
          </p>
        </section>
      )}

      {stage === "results" && result && (
        <section className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="Total rows" value={result.totalRows} />
            <StatCard label="Imported" value={result.totalImported} tone="success" />
            <StatCard label="Skipped" value={result.totalSkipped} tone="warning" />
            <StatCard
              label="Success rate"
              value={
                result.totalRows > 0
                  ? `${Math.round((result.totalImported / result.totalRows) * 100)}%`
                  : "—"
              }
            />
          </div>

          {result.warnings.length > 0 && (
            <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400">
              {result.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
              <button
                onClick={() => setResultTab("imported")}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                  resultTab === "imported"
                    ? "bg-brand-500 text-white"
                    : "text-neutral-600 dark:text-neutral-400"
                }`}
              >
                Imported ({result.totalImported})
              </button>
              <button
                onClick={() => setResultTab("skipped")}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                  resultTab === "skipped"
                    ? "bg-brand-500 text-white"
                    : "text-neutral-600 dark:text-neutral-400"
                }`}
              >
                Skipped ({result.totalSkipped})
              </button>
            </div>
            <button
              onClick={handleStartOver}
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <RotateCcw size={15} />
              Import another file
            </button>
          </div>

          {resultTab === "imported" ? (
            <DataTable
              columns={[...CRM_FIELDS]}
              rows={result.imported}
              emptyLabel="No records were successfully imported."
            />
          ) : (
            <DataTable
              columns={["reason", ...(result.headers || [])]}
              rows={result.skipped.map((s) => ({ reason: s.reason, ...s.originalRow }))}
              emptyLabel="Nothing was skipped — every row had an email or mobile number."
            />
          )}
        </section>
      )}
    </main>
  );
}
