import type {
  Airport,
  FlightSearchQuery,
  StaySearchQuery,
} from "../../../types/travel";

export const SEARCH_MODES = ["flights", "stays"] as const;
export type SearchMode = (typeof SEARCH_MODES)[number];

export type AssuranceIconType = "stay" | "flight" | "shield";

export interface FeaturedDestination {
  id: string;
  city: string;
  country: string;
  tag: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  airportCode: string;
}

export interface AssuranceItem {
  id: string;
  title: string;
  subtitle: string;
  icon: AssuranceIconType;
}

export interface HeroSectionProps {
  onStartExploring: () => void;
  inspirationsTargetId?: string;
}

export interface QuickSearchCardProps {
  airports: readonly Airport[];
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  flightQuery: FlightSearchQuery;
  stayQuery: StaySearchQuery;
  onFlightQueryChange: <K extends keyof FlightSearchQuery>(
    field: K,
    value: FlightSearchQuery[K]
  ) => void;
  onStayQueryChange: <K extends keyof StaySearchQuery>(
    field: K,
    value: StaySearchQuery[K]
  ) => void;
  onSwapAirports: () => void;
  onSearch: () => void;
}

export interface DestinationCardProps {
  destination: FeaturedDestination;
  onSelect: (destination: FeaturedDestination) => void;
}

export interface DestinationGridProps {
  destinations: readonly FeaturedDestination[];
  onSelectDestination: (destination: FeaturedDestination) => void;
  onExploreAll?: () => void;
}

export interface CityPreviewModalProps {
  destination: FeaturedDestination | null;
  onClose: () => void;
  onBookFlight: (destination: FeaturedDestination) => void;
  onBookStay: (destination: FeaturedDestination) => void;
}

export interface AssuranceStripProps {
  items: readonly AssuranceItem[];
}
