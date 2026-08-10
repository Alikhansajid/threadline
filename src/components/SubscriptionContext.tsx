"use client";

import { createContext, useContext } from "react";
import { PlanTier, SubscriptionStatus } from "@prisma/client";

type SubscriptionContextType = {
  plan: PlanTier | null;
  status: SubscriptionStatus | null;
  trialDaysLeft: number | null;
  isPastDue: boolean;
  isTrialing: boolean;
};

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export function SubscriptionProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: SubscriptionContextType;
}) {
  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error("useSubscription must be used within a SubscriptionProvider");
  }
  return context;
}
