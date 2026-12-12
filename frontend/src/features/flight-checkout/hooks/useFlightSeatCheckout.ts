import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../router/routes";
import type { CabinClass } from "../../../types/common";
import {
  calculateSeatSelectionTotal,
  createInitialFlightDraft,
  generateCabinSeats,
  loadFlightCheckoutDraft,
  saveFlightCheckoutDraft,
  SEAT_MAP_CABINS,
} from "../services/flightCheckoutService";
import type {
  FlightCheckoutDraft,
  FlightSegmentDirection,
  SeatMapItem,
  SeatSelectionEntry,
} from "../types/flightCheckout.types";

const SAMPLE_NAMES = ["Sarah", "Omar", "Lina", "Youssef", "Nour", "Karim"];

export function useFlightSeatCheckout() {
  const navigate = useNavigate();

  const [draft, setDraft] = useState<FlightCheckoutDraft>(() => {
    const loaded = loadFlightCheckoutDraft();
    if (loaded) {
      return {
        ...loaded,
        seatSelections: loaded.seatSelections ?? { outbound: [], return: [] },
      };
    }
    const fallback = createInitialFlightDraft();
    saveFlightCheckoutDraft(fallback);
    return fallback;
  });

  const [activeSegment, setActiveSegment] =
    useState<FlightSegmentDirection>("outbound");
  const [activeCabin, setActiveCabin] = useState<CabinClass>(draft.cabinClass);
  const [activeTravelerIndex, setActiveTravelerIndex] = useState(0);

  const travelerLabels = useMemo(
    () =>
      Array.from({ length: draft.travelersCount }, (_, idx) => {
        const name = SAMPLE_NAMES[idx] ?? `Guest ${idx + 1}`;
        return `Traveller ${idx + 1} · ${name}`;
      }),
    [draft.travelersCount]
  );

  const cabinConfig = useMemo(
    () =>
      SEAT_MAP_CABINS.find((cfg) => cfg.cabin === activeCabin) ??
      SEAT_MAP_CABINS[0],
    [activeCabin]
  );

  const seats = useMemo(
    () =>
      generateCabinSeats(draft.flight.flight_id, activeSegment, cabinConfig),
    [draft.flight.flight_id, activeSegment, cabinConfig]
  );

  const segmentSelections = draft.seatSelections[activeSegment];

  function handleToggleSeat(seat: SeatMapItem) {
    if (seat.status !== "available") return;

    setDraft((prev) => {
      const currentSegmentList = prev.seatSelections[activeSegment];
      const existingBySeat = currentSegmentList.find(
        (entry) => entry.flight_seat_id === seat.flight_seat_id
      );

      let nextSegmentList: SeatSelectionEntry[];
      if (existingBySeat) {
        nextSegmentList = currentSegmentList.filter(
          (entry) => entry.flight_seat_id !== seat.flight_seat_id
        );
      } else {
        const filtered = currentSegmentList.filter(
          (entry) => entry.travelerIndex !== activeTravelerIndex
        );
        const travelerName =
          SAMPLE_NAMES[activeTravelerIndex] ??
          `Guest ${activeTravelerIndex + 1}`;

        nextSegmentList = [
          ...filtered,
          {
            flight_seat_id: seat.flight_seat_id,
            seat_number: seat.seat_number,
            cabin_class: seat.cabin_class,
            travelerIndex: activeTravelerIndex,
            travelerLabel: travelerName,
            price: seat.price,
            tier: seat.tier,
          },
        ];
      }

      const nextDraft: FlightCheckoutDraft = {
        ...prev,
        seatSelections: {
          ...prev.seatSelections,
          [activeSegment]: nextSegmentList,
        },
      };
      saveFlightCheckoutDraft(nextDraft);
      return nextDraft;
    });
  }

  const seatsTotal = useMemo(
    () => calculateSeatSelectionTotal(draft.seatSelections),
    [draft.seatSelections]
  );

  function handleBackToFare() {
    saveFlightCheckoutDraft(draft);
    navigate(ROUTES.FLIGHT_CHECKOUT_FARE);
  }

  function handleContinueToTravellers() {
    saveFlightCheckoutDraft(draft);
    navigate(ROUTES.FLIGHT_CHECKOUT_TRAVELLERS);
  }

  return {
    draft,
    activeSegment,
    activeCabin,
    activeTravelerIndex,
    cabinConfig,
    cabinConfigs: SEAT_MAP_CABINS,
    seats,
    segmentSelections,
    travelerLabels,
    seatsTotal,
    setActiveSegment,
    setActiveCabin,
    setActiveTravelerIndex,
    handleToggleSeat,
    handleBackToFare,
    handleContinueToTravellers,
  };
}
