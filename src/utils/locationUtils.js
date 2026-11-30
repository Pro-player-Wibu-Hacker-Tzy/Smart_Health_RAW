const EARTH_RADIUS_METERS = 6_371_000;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

export function calculateHaversineDistance(start, end) {
  const coordinates = [
    start.latitude,
    start.longitude,
    end.latitude,
    end.longitude,
  ];

  if (
    !coordinates.every(Number.isFinite) ||
    Math.abs(start.latitude) > 90 ||
    Math.abs(end.latitude) > 90 ||
    Math.abs(start.longitude) > 180 ||
    Math.abs(end.longitude) > 180
  ) {
    throw new RangeError('Koordinat latitude atau longitude tidak valid.');
  }

  const latitudeDifference = toRadians(end.latitude - start.latitude);
  const longitudeDifference = toRadians(end.longitude - start.longitude);
  const startLatitude = toRadians(start.latitude);
  const endLatitude = toRadians(end.latitude);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(startLatitude) *
      Math.cos(endLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;
  const boundedHaversine = Math.min(1, Math.max(0, haversine));

  return (
    2 *
    EARTH_RADIUS_METERS *
    Math.atan2(
      Math.sqrt(boundedHaversine),
      Math.sqrt(1 - boundedHaversine),
    )
  );
}

export function formatDistance(distanceInMeters) {
  if (distanceInMeters >= 1000) {
    return `${(distanceInMeters / 1000).toFixed(1)} km`;
  }

  return `${Math.round(distanceInMeters)} m`;
}

export function createDemoMedicalMarkers(origin) {
  const latitudeOffset = 1 / 111_320;
  const longitudeOffset =
    1 / (111_320 * Math.max(Math.abs(Math.cos(toRadians(origin.latitude))), 0.01));
  const coordinateFromOffset = (northMeters, eastMeters) => ({
    latitude: Math.max(
      -90,
      Math.min(90, origin.latitude + northMeters * latitudeOffset),
    ),
    longitude:
      ((((origin.longitude + eastMeters * longitudeOffset + 180) % 360) + 360) %
        360) -
      180,
  });

  return [
    {
      id: 'demo-north-east',
      title: 'Pos Medis Demo 1',
      coordinate: coordinateFromOffset(350, 250),
    },
    {
      id: 'demo-south-west',
      title: 'Pos Medis Demo 2',
      coordinate: coordinateFromOffset(-450, -200),
    },
  ];
}
