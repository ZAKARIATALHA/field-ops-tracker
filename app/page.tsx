"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

type StoreRow = {
  city: string;
  cluster: string;
  storeName: string;
  storeCode: string;
};

type Toast =
  | { type: "success"; message: string }
  | { type: "error"; message: string };

const DISTRIBUTOR_OPTIONS = ["Sicotel", "Others"] as const;
type DistributorOption = (typeof DISTRIBUTOR_OPTIONS)[number];

const norm = (s: string) => s.trim().toLowerCase();

function dedupeByNorm<T>(items: T[], keyFn: (x: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const item of items) {
    const k = norm(keyFn(item));
    if (!k) continue;
    if (!seen.has(k)) seen.set(k, item);
  }
  return [...seen.values()];
}

export default function Page() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [storesError, setStoresError] = useState<string | null>(null);

  const [agentName, setAgentName] = useState("");
  const [cityKey, setCityKey] = useState("");
  const [clusterKey, setClusterKey] = useState("");
  const [storeKey, setStoreKey] = useState("");
  const [distributor, setDistributor] = useState<DistributorOption | "">("");
  const [otherDistributor, setOtherDistributor] = useState("");
  const [usedPortion, setUsedPortion] = useState<string>("");
  const [refurbPortion, setRefurbPortion] = useState<string>("");

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/stores", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load stores");
        if (!cancelled) setStores(data.stores ?? []);
      } catch (err) {
        if (!cancelled)
          setStoresError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        if (!cancelled) setLoadingStores(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const cities = useMemo(
    () =>
      dedupeByNorm(stores, (s) => s.city)
        .map((s) => s.city.trim())
        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })),
    [stores]
  );

  const clusters = useMemo(() => {
    if (!cityKey) return [];
    const inCity = stores.filter((s) => norm(s.city) === cityKey);
    return dedupeByNorm(inCity, (s) => s.cluster)
      .map((s) => s.cluster.trim())
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [stores, cityKey]);

  const storeOptions = useMemo(() => {
    if (!cityKey || !clusterKey) return [];
    return stores
      .filter(
        (s) => norm(s.city) === cityKey && norm(s.cluster) === clusterKey
      )
      .sort((a, b) =>
        a.storeName.localeCompare(b.storeName, undefined, {
          sensitivity: "base",
        })
      );
  }, [stores, cityKey, clusterKey]);

  function onCityChange(v: string) {
    setCityKey(norm(v));
    setClusterKey("");
    setStoreKey("");
  }
  function onClusterChange(v: string) {
    setClusterKey(norm(v));
    setStoreKey("");
  }

  function resetForm() {
    setAgentName("");
    setCityKey("");
    setClusterKey("");
    setStoreKey("");
    setDistributor("");
    setOtherDistributor("");
    setUsedPortion("");
    setRefurbPortion("");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const selected = storeOptions.find((s) => s.storeCode === storeKey);
    if (!selected) {
      setToast({ type: "error", message: "Please select a store." });
      return;
    }

    const finalDistributor =
      distributor === "Others" ? otherDistributor.trim() : distributor;
    if (!finalDistributor) {
      setToast({ type: "error", message: "Please specify the distributor." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentName: agentName.trim(),
          city: selected.city,
          cluster: selected.cluster,
          storeName: selected.storeName,
          storeCode: selected.storeCode,
          mainDistributor: finalDistributor,
          distributorType: distributor,
          usedPhonesPortion: Number(usedPortion),
          refurbishedPhonesPortion: Number(refurbPortion),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || data?.error || "Submission failed");
      setToast({ type: "success", message: "Submission recorded." });
      resetForm();
    } catch (err) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Submission failed",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const formInvalid =
    !agentName.trim() ||
    !cityKey ||
    !clusterKey ||
    !storeKey ||
    !distributor ||
    (distributor === "Others" && !otherDistributor.trim()) ||
    usedPortion === "" ||
    refurbPortion === "" ||
    Number(usedPortion) < 0 ||
    Number(usedPortion) > 100 ||
    Number(refurbPortion) < 0 ||
    Number(refurbPortion) > 100;

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-xl px-4 py-6 sm:py-10">
        <header className="mb-6 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cheil.png"
            alt="Cheil"
            className="h-10 w-auto object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Field Ops Tracker
            </h1>
            <p className="text-sm text-slate-500">
              Capture store-level distribution data
            </p>
          </div>
        </header>

        {storesError && (
          <div className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-medium">Could not load store mapping</div>
              <div className="text-red-700/80">{storesError}</div>
            </div>
          </div>
        )}

        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <Field label="Agent Name" required>
            <input
              type="text"
              required
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="Full name"
              className={inputClass}
              autoComplete="name"
            />
          </Field>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-slate-800">
              Market Location <span className="text-red-500">*</span>
            </legend>

            <Field label="City">
              <select
                value={cityKey}
                onChange={(e) => onCityChange(e.target.value)}
                required
                disabled={loadingStores || !!storesError}
                className={selectClass}
              >
                <option value="">
                  {loadingStores ? "Loading…" : "Select city"}
                </option>
                {cities.map((c) => (
                  <option key={norm(c)} value={norm(c)}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Cluster">
              <select
                value={clusterKey}
                onChange={(e) => onClusterChange(e.target.value)}
                required
                disabled={!cityKey}
                className={selectClass}
              >
                <option value="">
                  {cityKey ? "Select cluster" : "Select city first"}
                </option>
                {clusters.map((c) => (
                  <option key={norm(c)} value={norm(c)}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Store Name">
              <select
                value={storeKey}
                onChange={(e) => setStoreKey(e.target.value)}
                required
                disabled={!clusterKey}
                className={selectClass}
              >
                <option value="">
                  {clusterKey ? "Select store" : "Select cluster first"}
                </option>
                {storeOptions.map((s) => (
                  <option key={s.storeCode} value={s.storeCode}>
                    {s.storeName} - {s.storeCode}
                  </option>
                ))}
              </select>
            </Field>
          </fieldset>

          <Field label="Main Distributor" required>
            <select
              value={distributor}
              onChange={(e) =>
                setDistributor(e.target.value as DistributorOption | "")
              }
              required
              className={selectClass}
            >
              <option value="">Select distributor</option>
              {DISTRIBUTOR_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>

          {distributor === "Others" && (
            <Field label="Specify distributor" required>
              <input
                type="text"
                required
                value={otherDistributor}
                onChange={(e) => setOtherDistributor(e.target.value)}
                placeholder="Distributor name"
                className={inputClass}
              />
            </Field>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Used Phones Portion" required>
              <PercentInput value={usedPortion} onChange={setUsedPortion} />
            </Field>
            <Field label="Refurbished Phones Portion" required>
              <PercentInput value={refurbPortion} onChange={setRefurbPortion} />
            </Field>
          </div>

          <button
            type="submit"
            disabled={submitting || formInvalid}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? "Submitting…" : "Submit"}
          </button>
        </form>
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed inset-x-0 bottom-4 mx-auto flex max-w-sm items-start gap-2 rounded-lg border px-4 py-3 text-sm shadow-lg sm:bottom-6 ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          ) : (
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </main>
  );
}

const inputClass =
  "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400";
const selectClass = inputClass + " appearance-none";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function PercentInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        step={1}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass + " pr-9"}
        placeholder="0"
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500">
        %
      </span>
    </div>
  );
}
