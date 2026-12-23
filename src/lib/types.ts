// Frontend-only types. The backend will replace the mock data later.

export type DocState = "missing" | "submitted" | "approved" | "rejected";
export type Doc = { state: DocState; note?: string; expiry?: string; replaced?: boolean }; // replaced: the pro uploaded a new file, so admin must check it again
export type DocKey = "id" | "insurance" | "certificate";
export type AccountStatus = "pending" | "active" | "paused" | "removed" | "rejected";

export type Pro = {
  id: string;
  name: string;
  role: string;
  area: string;
  email: string;
  phone: string;
  joined: number;
  status: AccountStatus;
  qualification: string;
  docs: Record<DocKey, Doc>;
  rating: number;
  ratingCount: number;
  strikes: number;
  warnings: number;
  shiftsDone: number;
  skills: string[];
  note?: string; // reason for the last pause, removal or rejection
  photo?: string; // optional profile picture shops can see: "emoji:X" or "photo" (an uploaded image)
  photoChecked?: boolean; // the first picture is checked with the insurance check
  tax?: { dob: string; address: string; utr: string }; // asked before the first payout. Only admin sees it
};

export type Shop = {
  id: string;
  business: string;
  contact: string;
  email: string;
  phone: string;
  area: string;
  type: string;
  joined: number;
  status: AccountStatus;
  shiftsPosted: number;
  firstShiftUsed: boolean; // the free first shift, one per shop
  rating: number;
  ratingCount: number;
  warnings: number;
  note?: string;
};

export type ShiftStatus = "open" | "booked" | "done" | "cancelled";
export type Shift = {
  id: string;
  shopId: string;
  role: string;
  start: number; // ms, start of the shift
  startTime: string;
  endTime: string;
  area: string;
  shopPays: number; // what the shop pays
  skills: string[];
  urgent: boolean;
  status: ShiftStatus;
  hiredProId?: string;
  applicants: number;
  cancelledBy?: "shop" | "pro" | "admin";
  cancelReason?: string;
  noShow?: "pro" | "shop"; // set by admin
  outcomePercent?: number; // admin changed what the pro gets after a cancellation, in %
  chair?: boolean; // "Pro has clients": the pro pays the chair fee (shopPays here), GigBarber takes its fee from the shop side
};

export type PaymentStatus = "held" | "paid" | "refunded" | "partly-refunded";
export type Payment = {
  id: string;
  shiftId: string;
  shopId: string;
  proId: string;
  shopPays: number;
  proGets: number;
  fee: number; // GigBarber service fee. Admin only: it is never shown in the apps.
  firstShiftFree: boolean;
  status: PaymentStatus;
  at: number;
  refunded: number;
  proFinal?: number; // set when admin changed the split by hand after a part refund
  refundReason?: string;
  note?: string;
};

export type ReportAbout = "The shift" | "The shop" | "The pro" | "A payment";
export type Report = {
  id: string;
  at: number;
  about: ReportAbout;
  reason: string; // from the set list in the apps
  notes: string;
  fromRole: "shop" | "pro";
  fromId: string;
  targetId?: string; // the pro or shop being reported
  shiftId?: string;
  status: "open" | "resolved";
  outcome?: string;
  thread: { from: "user" | "admin"; text: string; at: number }[];
  chat: { from: "shop" | "pro"; text: string; flagged?: boolean }[]; // chat history for the shift
};

export type Settings = {
  serviceFeePercent: number; // charged to the shop, on top of the pro's price
  proHasClientsFeePercent: number; // same 19%, charged to the shop, never the pro
  firstShiftFree: boolean;
  shopCancelHours: number; // the line between early and late cancelling (24)
  shopCancelOver24hPays: number; // % of the shift the shop pays
  shopCancelUnder24hProGets: number;
  shopCancelOnDayProGets: number;
  strikesToPause: number;
  minRatingsToShow: number; // a rating stays hidden until it has this many ratings
  verificationTargetHours: number;
  autoConfirmHours: number; // after a shift ends, a shift nobody confirmed or reported confirms itself and the pro is paid
  insuranceReminderDays: number;
  insuranceFinalReminderDays: number; // the second, closer reminder (7 days)
  urgentFeePercent: number; // service fee on urgent shifts (22%), instead of the normal fee
  travelMiles: number[];
  roles: string[];
  skills: string[];
  cities: string[]; // where the service runs (more later)
  languages: string[];
  reportReasons: string[];
};

export type DataRequest = {
  id: string;
  role: "pro" | "shop";
  userId: string;
  kind: "export" | "erase"; // a copy of their data, or delete it (UK GDPR)
  at: number;
  status: "open" | "done" | "declined";
  note?: string; // why it was declined, or what was done
};

export type Activity = { id: string; at: number; text: string };

export type DB = {
  pros: Pro[];
  shops: Shop[];
  shifts: Shift[];
  payments: Payment[];
  reports: Report[];
  dataRequests: DataRequest[];
  settings: Settings;
  activity: Activity[];
};
