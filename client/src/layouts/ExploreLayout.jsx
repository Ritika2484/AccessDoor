import { useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { defaultExploreSearch, featureOptions } from '../data/places.js';

export default function ExploreLayout() {
  const { state } = useLocation();
  const [search, setSearch] = useState(() => ({
    ...defaultExploreSearch,
    requiredFeatures: featureOptions
      .filter(({ value }) => value === state?.feature)
      .map(({ value }) => value),
  }));
  const [selectedId, setSelectedId] = useState(null);

  return <Outlet context={{ search, setSearch, selectedId, setSelectedId }} />;
}
