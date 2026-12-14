"use client";
import { createContext } from "react";

/** Jalankan workflow dari kartu Start dengan id ini (dipakai tombol ▶ di kartu Start). */
export const RunFromStart = createContext<(startId: string) => void>(() => {});
