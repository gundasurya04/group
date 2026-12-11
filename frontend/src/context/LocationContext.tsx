import React, { createContext, useContext, useEffect, useState } from "react";
import { communityApi } from "../api/endpoints";
import { useAuth } from "./AuthContext";
import type { Community } from "../types";

interface LocationContextValue {
  communities: Community[];
  selectedCommunityId: number | null;
  selectedCommunity: Community | null;
  setSelectedCommunityId: (id: number | null) => void;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedCommunityId, setSelectedCommunityIdState] = useState<number | null>(() => {
    const saved = localStorage.getItem("groupcart_community_id");
    return saved ? Number(saved) : null;
  });

  useEffect(() => {
    void communityApi.list().then((list) => {
      setCommunities(list);
      if (!selectedCommunityId && list.length > 0) {
        setSelectedCommunityIdState(user?.primaryCommunity?.id ?? list[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (user?.primaryCommunity) {
      setSelectedCommunityIdState(user.primaryCommunity.id);
    }
  }, [user?.primaryCommunity?.id]);

  const setSelectedCommunityId = (id: number | null) => {
    setSelectedCommunityIdState(id);
    if (id !== null) {
      localStorage.setItem("groupcart_community_id", String(id));
    } else {
      localStorage.removeItem("groupcart_community_id");
    }
  };

  const selectedCommunity = communities.find((c) => c.id === selectedCommunityId) ?? null;

  return (
    <LocationContext.Provider
      value={{ communities, selectedCommunityId, selectedCommunity, setSelectedCommunityId }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocationContext must be used within LocationProvider");
  return ctx;
}
