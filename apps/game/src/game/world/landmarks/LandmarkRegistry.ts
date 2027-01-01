export interface LandmarkPresentation {
  category: string;
  label: string;
}

const amenityLabels: Record<string, string> = {
  blood_bank: "Health service",
  bus_station: "Bus station",
  cafe: "Cafe",
  clinic: "Clinic",
  dentist: "Dental clinic",
  hospital: "Hospital",
  marketplace: "Market",
  school: "School",
  university: "University",
};

export function landmarkPresentation(tags: Record<string, string>): LandmarkPresentation | null {
  if (tags.place === "town") return { category: "town", label: "Town" };
  if (tags.railway === "station") return { category: "railway", label: "Railway station" };
  if (tags.amenity === "bus_station") return { category: "transit", label: "Bus station" };
  if (tags.public_transport === "station")
    return { category: "transit", label: "Public transport" };
  const amenity = tags.amenity;
  if (amenity && amenityLabels[amenity]) {
    return { category: "public-service", label: amenityLabels[amenity] };
  }
  if (tags.historic) return { category: "cultural", label: "Historic place" };
  if (tags.tourism) return { category: "visitor", label: "Visitor landmark" };
  if (tags.shop) return { category: "shop", label: `${tags.shop.replaceAll("_", " ")} shop` };
  if (tags.office)
    return { category: "office", label: `${tags.office.replaceAll("_", " ")} office` };
  if (tags.public_transport) return { category: "transit", label: "Transit stop" };
  return null;
}
