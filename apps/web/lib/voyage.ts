export const VOYAGE_STATIONS = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "services", label: "Services" },
  { id: "contact", label: "Contact" },
  { id: "tracking", label: "Tracking" },
] as const;

export type VoyageStationId = (typeof VOYAGE_STATIONS)[number]["id"];
