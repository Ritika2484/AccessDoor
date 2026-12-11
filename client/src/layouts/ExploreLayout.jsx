import { useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { demoOrigin, featureOptions } from '../data/places.js';

export default function ExploreLayout() {
  const { state } = useLocation();
  const [search, setSearch] = useState(() => ({
    center: demoOrigin,
    radiusMeters: 5000,
    category: '',
    requiredFeatures: featureOptions
      .filter(({ value }) => value === state?.feature)
      .map(({ value }) => value),
  }));
  const [selectedId, setSelectedId] = useState(null);

  return <Outlet context={{ search, setSearch, selectedId, setSelectedId }} />;
}
