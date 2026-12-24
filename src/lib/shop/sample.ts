import type { Bill, Product } from "@/lib/engine/types";

/** A made-up shop. Every price and bill here is sample data. */
export const PRODUCTS: Product[] = [
  { id: "surf", price: 140, name: "Surf 1kg", aliases: ["Surf", "सर्फ", "Sarf", "Surf Excel", "SURF EXL 1KG"], packSize: 12, color: "#1f5fd0", shape: "pouch" },
  { id: "maggi", price: 14, name: "Maggi 70g", aliases: ["Maggi", "मैगी", "Maggie noodles"], packSize: 48, color: "#f6b80c", shape: "pouch" },
  { id: "parle", price: 10, name: "Parle-G 80g", aliases: ["Parle G", "पारले जी", "Parle G biscuit"], packSize: 24, color: "#e2672a", shape: "box" },
  { id: "tata-salt", price: 28, name: "Tata Salt 1kg", aliases: ["Tata Salt", "Namak", "टाटा नमक", "नमक"], packSize: 25, color: "#c9334a", shape: "pouch" },
  { id: "colgate", price: 62, name: "Colgate 100g", aliases: ["Colgate", "कोलगेट"], packSize: 12, color: "#d3202f", shape: "box" },
  { id: "lifebuoy", price: 36, name: "Lifebuoy soap", aliases: ["Lifebuoy", "Lifeboy sabun", "लाइफबॉय"], packSize: 24, color: "#b3202c", shape: "box" },
  { id: "oil", price: 158, name: "Fortune Oil 1L", aliases: ["Fortune oil", "Tel", "फॉर्च्यून तेल", "तेल"], packSize: 12, color: "#e0a81c", shape: "bottle" },
];

export const SAMPLE_COUNT = "Surf 18, Maggi 40, Parle-G 24";

export const SAMPLE_BILL: Bill = {
  supplier: "Gupta Agency",
  number: "GA-1207",
  date: "2026-12-24",
  total: 3196,
  creditDays: 7,
  lines: [
    { text: "SURF EXL 1KG", quantity: 20, unit: "piece", rate: 125, amount: 2500, free: null },
    { text: "MAGGI 70G", quantity: 40, unit: "piece", rate: 12, amount: 480, free: null },
    { text: "PARLE G 80G", quantity: 24, unit: "piece", rate: 9, amount: 216, free: null },
  ],
};
