/** Gentle falling snow behind everything. Two slowly moving layers, so it stays light on low-spec devices. */
export function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true">
      <div className="snow-layer snow-layer--far" />
      <div className="snow-layer snow-layer--near" />
    </div>
  );
}
