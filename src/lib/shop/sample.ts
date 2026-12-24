import type { Bill, PastRate, Product } from "@/lib/engine/types";

/** A made-up shop. Every price and bill here is sample data. */
export const PRODUCTS: Product[] = [
  { id: "surf", name: "Surf 1kg", aliases: ["Surf", "सर्फ", "Surf Excel", "SURF EXL 1KG"], packSize: 12, color: "#1f5fd0", shape: "pouch" },
  { id: "maggi", name: "Maggi 70g", aliases: ["Maggi", "मैगी", "Maggie noodles"], packSize: 48, color: "#f6b80c", shape: "pouch" },
  { id: "parle", name: "Parle-G 80g", aliases: ["Parle G", "पारले जी", "Parle G biscuit"], packSize: 24, color: "#e2672a", shape: "box" },
  { id: "tata-salt", name: "Tata Salt 1kg", aliases: ["Tata Salt", "Namak", "टाटा नमक", "नमक"], packSize: 25, color: "#c9334a", shape: "pouch" },
  { id: "colgate", name: "Colgate 100g", aliases: ["Colgate", "कोलगेट"], packSize: 12, color: "#d3202f", shape: "box" },
  { id: "lifebuoy", name: "Lifebuoy soap", aliases: ["Lifebuoy", "Lifeboy sabun", "लाइफबॉय"], packSize: 24, color: "#b3202c", shape: "box" },
  { id: "oil", name: "Fortune Oil 1L", aliases: ["Fortune oil", "Tel", "फॉर्च्यून तेल", "तेल"], packSize: 12, color: "#e0a81c", shape: "bottle" },
];

export const HISTORY: PastRate[] = [
  { productId: "surf", supplier: "Gupta Agency", rate: 120, date: "2026-12-10", billNumber: "GA-1182" },
  { productId: "maggi", supplier: "Gupta Agency", rate: 12, date: "2026-12-10", billNumber: "GA-1182" },
  { productId: "parle", supplier: "Gupta Agency", rate: 9, date: "2026-12-10", billNumber: "GA-1182" },
];

export const SAMPLE_COUNT = "Surf 18, Maggi 40, Parle-G 24";

export const SAMPLE_BILL: Bill = {
  supplier: "Gupta Agency",
  number: "GA-1207",
  date: "2026-12-24",
  total: 3196,
  lines: [
    { text: "SURF EXL 1KG", quantity: 20, unit: "piece", rate: 125, amount: 2500, free: null },
    { text: "MAGGI 70G", quantity: 40, unit: "piece", rate: 12, amount: 480, free: null },
    { text: "PARLE G 80G", quantity: 24, unit: "piece", rate: 9, amount: 216, free: null },
  ],
};
