import { istToday } from "./index";
import type { Category } from "@/lib/validation/enums";

export type ServiceFormInitial = {
  category: Category | null;
  applianceLabel: string;
  serviceDate: string;
  workDone: string;
  parts: string;
  amountPaid: string;
  warrantyDays: number | null;
  proFirstName: string;
};

export function emptyInitial(): ServiceFormInitial {
  return {
    category: null,
    applianceLabel: "",
    serviceDate: istToday(),
    workDone: "",
    parts: "",
    amountPaid: "",
    warrantyDays: 30,
    proFirstName: "",
  };
}
