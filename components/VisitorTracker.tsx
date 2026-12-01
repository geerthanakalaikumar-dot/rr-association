"use client";

import { useEffect } from "react";
import { recordSiteVisit } from "@/lib/supabase/publicTracking";

export default function VisitorTracker() {
  useEffect(() => {
    void recordSiteVisit();
  }, []);

  return null;
}
