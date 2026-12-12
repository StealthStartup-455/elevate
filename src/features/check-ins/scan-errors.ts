import { useSyncExternalStore } from "react";

// Desk scan problems (#272): a barcode the camera read that isn't a student ID
// or belongs to nobody here. The camera reports it, and the desk's arrival
// toasts show it in red, in the same stack, with a way to the Check in dialog.

export type ScanError = { id: number; message: string; text: string };

let errors: ScanError[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// `text` is what was read, so Check in can start with it typed in.
export function reportScanError(message: string, text: string): void {
  errors = [...errors, { id: nextId++, message, text }].slice(-3);
  emit();
}

export function dismissScanError(id: number): void {
  errors = errors.filter((e) => e.id !== id);
  emit();
}

// The errors right now, for the hook and for tests.
export function currentScanErrors(): ScanError[] {
  return errors;
}

// The server has no scan errors. It must be the same array every time:
// React compares snapshots by identity, and a new [] on each call reads as
// "the store changed", which it reports as an error (and can loop).
const NO_ERRORS: ScanError[] = [];

export function useScanErrors(): ScanError[] {
  return useSyncExternalStore(subscribe, currentScanErrors, () => NO_ERRORS);
}

// For tests.
export function clearScanErrors(): void {
  errors = [];
  emit();
}
