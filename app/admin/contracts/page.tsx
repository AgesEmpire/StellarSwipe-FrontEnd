"use client";

import { AppShell } from "@/components/AppShell";
import { ContractParameterDashboard } from "@/components/admin/ContractParameterDashboard";

export default function AdminContractParametersPage() {
  return (
    <AppShell>
      <ContractParameterDashboard />
    </AppShell>
  );
}
