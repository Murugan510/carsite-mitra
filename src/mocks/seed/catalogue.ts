import type { Dealership, VehicleCategory } from "@/types/domain";

/** Demo locations (project decision, not from the brief). */
export const DEALERSHIPS: readonly Dealership[] = [
  { id: "hsr", name: "HSR Layout", city: "Bengaluru" },
  { id: "wfd", name: "Whitefield", city: "Bengaluru" },
  { id: "inr", name: "Indiranagar", city: "Bengaluru" },
];

type CatalogueEntry = {
  make: string;
  model: string;
  category: VehicleCategory;
  /** Sample price band in EUR for a used vehicle. Demo data only. */
  priceEur: [min: number, max: number];
};

export const CATALOGUE: readonly CatalogueEntry[] = [
  { make: "Maruti Suzuki", model: "Swift", category: "Hatchback", priceEur: [5500, 8500] },
  { make: "Maruti Suzuki", model: "Baleno", category: "Hatchback", priceEur: [6500, 9500] },
  { make: "Maruti Suzuki", model: "Ertiga", category: "MPV", priceEur: [8500, 12500] },
  { make: "Hyundai", model: "i20", category: "Hatchback", priceEur: [7000, 10500] },
  { make: "Hyundai", model: "Creta", category: "SUV", priceEur: [12000, 19000] },
  { make: "Hyundai", model: "Verna", category: "Sedan", priceEur: [10000, 15000] },
  { make: "Tata", model: "Nexon", category: "SUV", priceEur: [9000, 14000] },
  { make: "Tata", model: "Altroz", category: "Hatchback", priceEur: [6500, 9500] },
  { make: "Mahindra", model: "XUV700", category: "SUV", priceEur: [17000, 26000] },
  { make: "Mahindra", model: "Scorpio-N", category: "SUV", priceEur: [15000, 22000] },
  { make: "Kia", model: "Seltos", category: "SUV", priceEur: [12500, 19500] },
  { make: "Kia", model: "Carens", category: "MPV", priceEur: [11000, 17000] },
  { make: "Honda", model: "City", category: "Sedan", priceEur: [10500, 15500] },
  { make: "Toyota", model: "Innova Crysta", category: "MPV", priceEur: [18000, 27000] },
  { make: "Toyota", model: "Glanza", category: "Hatchback", priceEur: [6500, 9500] },
  { make: "Skoda", model: "Octavia", category: "Sedan", priceEur: [16000, 24000] },
  { make: "Skoda", model: "Superb", category: "Estate", priceEur: [22000, 32000] },
  { make: "Volkswagen", model: "Virtus", category: "Sedan", priceEur: [11500, 17000] },
];
