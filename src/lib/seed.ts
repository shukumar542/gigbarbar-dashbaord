import type { DB, Doc, Settings } from "./types";

const H = 3600 * 1000;
const D = 24 * H;

// Money rules, same as the apps: the shop pays the pro's price plus the service fee.
// Admin sees all three numbers. The apps never show the fee.
export const split = (shopPays: number, feePercent: number) => {
  // Whole pence, nearest penny, same as the apps. The fee is whatever is left of what the shop paid.
  const proGets = Math.round((shopPays / (1 + feePercent / 100)) * 100) / 100;
  return { proGets, fee: Math.round((shopPays - proGets) * 100) / 100 };
};

export const DEFAULT_SETTINGS: Settings = {
  serviceFeePercent: 19,
  proHasClientsFeePercent: 19,
  firstShiftFree: true,
  shopCancelHours: 24,
  shopCancelOver24hPays: 0,
  shopCancelUnder24hProGets: 50,
  shopCancelOnDayProGets: 100,
  strikesToPause: 3,
  minRatingsToShow: 3,
  verificationTargetHours: 48,
  autoConfirmHours: 24,
  insuranceReminderDays: 30,
  insuranceFinalReminderDays: 7,
  urgentFeePercent: 22,
  travelMiles: [1, 3, 5, 10, 15, 20],
  roles: ["Barber", "Hairdresser", "Stylist", "Junior"],
  skills: ["Skin fades", "Scissor cuts", "Beard shave and trim", "Hot towel shave", "Afro hair", "Threading", "Ear and nose waxing", "Ear and nose flaming"],
  cities: ["London"],
  languages: ["English"],
  reportReasons: ["No-show", "Late", "Behaviour", "Payment", "Profile photo", "Other"],
};

const ok = (expiry?: string): Doc => ({ state: "approved", expiry });
const sent = (expiry?: string): Doc => ({ state: "submitted", expiry });
const none: Doc = { state: "missing" };

export function seed(): DB {
  const now = Date.now();
  const fee = DEFAULT_SETTINGS.serviceFeePercent;
  const pay = (shopPays: number) => ({ shopPays, ...split(shopPays, fee) });

  return {
    settings: DEFAULT_SETTINGS,
    dataRequests: [
      { id: "dr1", role: "pro", userId: "p1", kind: "export", at: now - 3 * D, status: "open" },
      { id: "dr2", role: "pro", userId: "p9", kind: "erase", at: now - 27 * D, status: "open", note: "Asked by email: please delete my account and data." },
      { id: "dr3", role: "shop", userId: "sh5", kind: "erase", at: now - 2 * D, status: "open" },
      { id: "dr4", role: "shop", userId: "sh2", kind: "export", at: now - 20 * D, status: "done", note: "Copy sent to the shop email." },
    ],
    pros: [
      { id: "p1", name: "Jamal Rahman", tax: { dob: "1991-04-12", address: "11 Mare Street, London E8 4RP", utr: "1234567810" }, role: "Barber", area: "Hackney", email: "jamal.r@example.com", phone: "07700 900141", joined: now - 120 * D, status: "active", qualification: "NVQ / City & Guilds / VTCT", docs: { id: ok(), insurance: ok("2027-03-14"), certificate: ok() }, rating: 4.9, ratingCount: 38, strikes: 0, warnings: 0, shiftsDone: 31, skills: ["Skin fades", "Hot towel shave"], photo: "emoji:💈", photoChecked: true },
      { id: "p2", name: "Aisha Khan", tax: { dob: "1992-04-12", address: "12 Mare Street, London E8 4RP", utr: "1234567820" }, role: "Stylist", area: "Stratford", email: "aisha.k@example.com", phone: "07700 900142", joined: now - 95 * D, status: "active", qualification: "Other certificate (UK or abroad)", docs: { id: ok(), insurance: ok("2026-12-30"), certificate: ok() }, rating: 4.7, ratingCount: 21, strikes: 1, warnings: 0, shiftsDone: 19, skills: ["Afro hair", "Threading"] },
      { id: "p3", name: "Marcus Taylor", tax: { dob: "1993-04-12", address: "13 Mare Street, London E8 4RP", utr: "1234567830" }, role: "Barber", area: "Peckham", email: "marcus.t@example.com", phone: "07700 900143", joined: now - 70 * D, status: "active", qualification: "No certificate (experienced)", docs: { id: ok(), insurance: ok("2027-01-20"), certificate: ok() }, rating: 4.6, ratingCount: 14, strikes: 0, warnings: 1, shiftsDone: 12, skills: ["Skin fades", "Scissor cuts", "Beard shave and trim"], photo: "photo", photoChecked: true },
      { id: "p4", name: "Priya Sharma", role: "Hairdresser", area: "Islington", email: "priya.s@example.com", phone: "07700 900144", joined: now - 60 * D, status: "active", qualification: "NVQ / City & Guilds / VTCT", docs: { id: ok(), insurance: { state: "submitted", expiry: "2027-06-01", replaced: true }, certificate: ok() }, rating: 4.8, ratingCount: 9, strikes: 0, warnings: 0, shiftsDone: 9, skills: ["Scissor cuts", "Afro hair"] },
      { id: "p5", name: "Daniel Osei", role: "Barber", area: "Brixton", email: "daniel.o@example.com", phone: "07700 900145", joined: now - 150 * D, status: "active", qualification: "NVQ / City & Guilds / VTCT", docs: { id: ok(), insurance: ok("2027-05-09"), certificate: ok() }, rating: 4.9, ratingCount: 27, strikes: 2, warnings: 1, shiftsDone: 40, skills: ["Skin fades", "Beard shave and trim", "Ear and nose waxing"] },
      { id: "p6", name: "Sofia Martins", role: "Stylist", area: "Camden", email: "sofia.m@example.com", phone: "07700 900146", joined: now - 6 * H, status: "pending", qualification: "Other certificate (UK or abroad)", docs: { id: sent(), insurance: sent("2027-04-01"), certificate: sent() }, rating: 0, ratingCount: 0, strikes: 0, warnings: 0, shiftsDone: 0, skills: ["Scissor cuts", "Threading"], photo: "photo", photoChecked: false },
      { id: "p7", name: "Kwame Asante", role: "Barber", area: "Lewisham", email: "kwame.a@example.com", phone: "07700 900147", joined: now - 20 * H, status: "pending", qualification: "Other certificate (UK or abroad)", docs: { id: ok(), insurance: sent("2026-12-18"), certificate: sent() }, rating: 0, ratingCount: 0, strikes: 0, warnings: 0, shiftsDone: 0, skills: ["Skin fades", "Afro hair", "Hot towel shave"], photo: "emoji:😎", photoChecked: false },
      { id: "p8", name: "Ellie Walker", role: "Junior", area: "Bethnal Green", email: "ellie.w@example.com", phone: "07700 900148", joined: now - 30 * H, status: "pending", qualification: "Still training", docs: { id: sent(), insurance: none, certificate: none }, rating: 0, ratingCount: 0, strikes: 0, warnings: 0, shiftsDone: 0, skills: ["Scissor cuts", "Ear and nose flaming"] },
      { id: "p9", name: "Tom Barlow", role: "Barber", area: "Walthamstow", email: "tom.b@example.com", phone: "07700 900149", joined: now - 200 * D, status: "paused", qualification: "NVQ / City & Guilds / VTCT", docs: { id: ok(), insurance: ok("2026-12-20"), certificate: ok() }, rating: 4.1, ratingCount: 11, strikes: 3, warnings: 2, shiftsDone: 22, skills: ["Skin fades"], note: "Three strikes. Paused until admin reviews." },
      { id: "p10", name: "Raj Patel", role: "Barber", area: "Ilford", email: "raj.p@example.com", phone: "07700 900150", joined: now - 3 * D, status: "rejected", qualification: "No certificate (experienced)", docs: { id: { state: "rejected", note: "Photo ID is blurred. Please upload it again." }, insurance: none, certificate: none }, rating: 0, ratingCount: 0, strikes: 0, warnings: 0, shiftsDone: 0, skills: ["Skin fades"], note: "Photo ID could not be read." },
    ],
    shops: [
      { id: "sh1", business: "Cage Barber", contact: "Sam Carter", email: "sam@cagebarber.example", phone: "07700 900123", area: "Bethnal Green", type: "Barbershop", joined: now - 110 * D, status: "active", shiftsPosted: 18, firstShiftUsed: true, rating: 4.8, ratingCount: 24, warnings: 0 },
      { id: "sh2", business: "Kings Cuts", contact: "Leo King", email: "leo@kingscuts.example", phone: "07700 900124", area: "Hackney", type: "Barbershop", joined: now - 80 * D, status: "active", shiftsPosted: 9, firstShiftUsed: true, rating: 4.5, ratingCount: 12, warnings: 0 },
      { id: "sh3", business: "Studio 7", contact: "Nadia Ali", email: "nadia@studio7.example", phone: "07700 900125", area: "Shoreditch", type: "Hair salon", joined: now - 64 * D, status: "active", shiftsPosted: 14, firstShiftUsed: true, rating: 4.9, ratingCount: 18, warnings: 0 },
      { id: "sh4", business: "The Fade Room", contact: "Chris Dean", email: "chris@faderoom.example", phone: "07700 900126", area: "Peckham", type: "Barbershop", joined: now - 2 * D, status: "active", shiftsPosted: 1, firstShiftUsed: false, rating: 0, ratingCount: 0, warnings: 0 },
      { id: "sh5", business: "Glow Salon", contact: "Maya Ross", email: "maya@glowsalon.example", phone: "07700 900127", area: "Brixton", type: "Hair salon", joined: now - 130 * D, status: "paused", shiftsPosted: 11, firstShiftUsed: true, rating: 3.4, ratingCount: 7, warnings: 2, note: "Two payment reports. Paused while we look into it." },
    ],
    shifts: [
      { id: "s11", shopId: "sh1", role: "Barber", start: now + 2 * D, startTime: "09:00", endTime: "18:00", area: "Bethnal Green", shopPays: 60, skills: [], urgent: false, status: "open", applicants: 2, chair: true },
      { id: "s12", shopId: "sh3", role: "Hairdresser", start: now + 5 * D, startTime: "10:00", endTime: "19:00", area: "Shoreditch", shopPays: 45, skills: [], urgent: false, status: "booked", hiredProId: "p4", applicants: 1, chair: true },
      { id: "s1", shopId: "sh1", role: "Barber", start: now + 3 * D, startTime: "09:00", endTime: "17:30", area: "Bethnal Green", shopPays: 150, skills: ["Skin fades", "Beard shave and trim"], urgent: false, status: "open", applicants: 3 },
      { id: "s2", shopId: "sh2", role: "Barber", start: now + 5 * H, startTime: "14:00", endTime: "19:00", area: "Hackney", shopPays: 95, skills: ["Scissor cuts"], urgent: true, status: "open", applicants: 0 },
      { id: "s3", shopId: "sh3", role: "Hairdresser", start: now + 4 * D, startTime: "10:00", endTime: "16:00", area: "Shoreditch", shopPays: 120, skills: ["Afro hair"], urgent: false, status: "open", applicants: 1 },
      { id: "s4", shopId: "sh1", role: "Barber", start: now + 2 * D, startTime: "10:00", endTime: "18:00", area: "Bethnal Green", shopPays: 160, skills: ["Skin fades"], urgent: false, status: "booked", hiredProId: "p1", applicants: 2 },
      { id: "s5", shopId: "sh3", role: "Stylist", start: now - 2 * D, startTime: "09:00", endTime: "15:00", area: "Shoreditch", shopPays: 110, skills: ["Threading"], urgent: false, status: "done", hiredProId: "p2", applicants: 2 },
      { id: "s6", shopId: "sh2", role: "Barber", start: now - 5 * D, startTime: "09:00", endTime: "17:00", area: "Hackney", shopPays: 130, skills: ["Skin fades", "Hot towel shave"], urgent: false, status: "done", hiredProId: "p1", applicants: 4 },
      { id: "s7", shopId: "sh1", role: "Barber", start: now - 9 * D, startTime: "10:00", endTime: "18:00", area: "Bethnal Green", shopPays: 140, skills: ["Skin fades"], urgent: false, status: "done", hiredProId: "p5", applicants: 3 },
      { id: "s8", shopId: "sh5", role: "Stylist", start: now - 6 * D, startTime: "11:00", endTime: "17:00", area: "Brixton", shopPays: 100, skills: ["Scissor cuts"], urgent: false, status: "done", hiredProId: "p4", applicants: 1 },
      { id: "s9", shopId: "sh2", role: "Barber", start: now - 3 * D, startTime: "10:00", endTime: "16:00", area: "Hackney", shopPays: 120, skills: ["Skin fades"], urgent: false, status: "cancelled", hiredProId: "p9", applicants: 2, cancelledBy: "pro", cancelReason: "Pro did not turn up" },
      { id: "s10", shopId: "sh4", role: "Barber", start: now + 6 * D, startTime: "09:00", endTime: "13:00", area: "Peckham", shopPays: 80, skills: ["Skin fades"], urgent: false, status: "open", applicants: 0 },
    ],
    payments: [
      { id: "pay1", shiftId: "s6", shopId: "sh2", proId: "p1", ...pay(130), firstShiftFree: false, status: "paid", at: now - 4 * D, refunded: 0 },
      { id: "pay2", shiftId: "s5", shopId: "sh3", proId: "p2", ...pay(110), firstShiftFree: false, status: "paid", at: now - 1 * D, refunded: 0 },
      { id: "pay3", shiftId: "s7", shopId: "sh1", proId: "p5", ...pay(140), firstShiftFree: false, status: "paid", at: now - 8 * D, refunded: 0 },
      { id: "pay4", shiftId: "s8", shopId: "sh5", proId: "p4", ...pay(100), firstShiftFree: false, status: "held", at: now - 5 * D, refunded: 0, note: "Held while the payment report is open." },
      { id: "pay5", shiftId: "s4", shopId: "sh1", proId: "p1", ...pay(160), firstShiftFree: false, status: "held", at: now - 1 * D, refunded: 0, note: "Held until the shift is done." },
      { id: "pay6", shiftId: "s9", shopId: "sh2", proId: "p9", ...pay(120), firstShiftFree: false, status: "refunded", at: now - 3 * D, refunded: 120, note: "Pro did not turn up. Shop paid nothing." },
    ],
    reports: [
      {
        id: "r1", at: now - 5 * H, about: "A payment", reason: "Payment", notes: "I finished the shift on Monday and the money has not come through yet.", fromRole: "pro", fromId: "p4", targetId: "sh5", shiftId: "s8", status: "open",
        thread: [{ from: "user", text: "I finished the shift on Monday and the money has not come through yet.", at: now - 5 * H }],
        chat: [{ from: "shop", text: "Thanks for coming in today." }, { from: "pro", text: "No problem, will the payment be today?" }, { from: "shop", text: "We will sort it out later this week." }],
      },
      {
        id: "r2", at: now - 2 * D, about: "The pro", reason: "No-show", notes: "The pro never turned up and did not answer the chat.", fromRole: "shop", fromId: "sh2", targetId: "p9", shiftId: "s9", status: "open",
        thread: [{ from: "user", text: "The pro never turned up and did not answer the chat.", at: now - 2 * D }],
        chat: [{ from: "shop", text: "Are you on your way? We open in 20 minutes." }, { from: "shop", text: "Please reply, we have clients waiting." }],
      },
      {
        id: "r3", at: now - 28 * H, about: "The pro", reason: "Behaviour", notes: "The pro asked me to message him on WhatsApp to book directly.", fromRole: "shop", fromId: "sh1", targetId: "p3", shiftId: "s7", status: "open",
        thread: [{ from: "user", text: "The pro asked me to message him on WhatsApp to book directly.", at: now - 28 * H }],
        chat: [{ from: "pro", text: "Next time book me direct, it is cheaper for you.", flagged: true }, { from: "pro", text: "Message me on whatsapp", flagged: true }, { from: "shop", text: "I would rather keep it in the app." }],
      },
      {
        id: "r4", at: now - 6 * D, about: "The shop", reason: "Late", notes: "The shop opened 40 minutes late, so I could not start on time.", fromRole: "pro", fromId: "p5", targetId: "sh1", shiftId: "s7", status: "resolved", outcome: "Replied to both sides. No further action.",
        thread: [{ from: "user", text: "The shop opened 40 minutes late, so I could not start on time.", at: now - 6 * D }, { from: "admin", text: "Thanks for telling us. We have spoken to the shop.", at: now - 5 * D }],
        chat: [{ from: "pro", text: "I am outside, nobody is here yet." }, { from: "shop", text: "So sorry, stuck on the bus. 30 minutes." }],
      },
      {
        id: "r6", at: now - 2 * H, about: "The pro", reason: "Profile photo", notes: "The picture is not appropriate for a profile.", fromRole: "shop", fromId: "sh2", targetId: "p7", status: "open",
        thread: [{ from: "user", text: "The picture is not appropriate for a profile.", at: now - 2 * H }],
        chat: [],
      },
      {
        id: "r5", at: now - 3 * H, about: "The shift", reason: "Other", notes: "The shift address on the booking is wrong. It shows the old shop.", fromRole: "pro", fromId: "p1", shiftId: "s4", status: "open",
        thread: [{ from: "user", text: "The shift address on the booking is wrong. It shows the old shop.", at: now - 3 * H }],
        chat: [],
      },
    ],
    activity: [
      { id: "a1", at: now - 3 * H, text: "New report from Jamal Rahman about a shift" },
      { id: "a2", at: now - 5 * H, text: "New report from Priya Sharma about a payment" },
      { id: "a3", at: now - 6 * H, text: "Sofia Martins signed up and sent her documents" },
      { id: "a4", at: now - 20 * H, text: "Kwame Asante signed up. Photo ID approved." },
      { id: "a5", at: now - 1 * D, text: "Studio 7 paid £110 for a shift" },
    ],
  };
}
