// By whatever way Maps suggests, for places that may be across the city.
export function wayTo(destination: string, ios: boolean) {
  const target = encodeURIComponent(destination);
  return ios ? `https://maps.apple.com/?daddr=${target}` : `https://www.google.com/maps/dir/?api=1&destination=${target}`;
}

// Omit the origin so Maps can determine it without sharing it with the app.
export function walkingRoute(destination: string, ios: boolean) {
  const target = encodeURIComponent(destination);
  return ios
    ? `https://maps.apple.com/?daddr=${target}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${target}&travelmode=walking&dir_action=navigate`;
}
