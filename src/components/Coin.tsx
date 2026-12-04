import { Icon } from './Icon';

/** A snowflake coin. Always the same look: counter, flights, tally and prices. */
export function Coin({ size = '1em' }: { size?: string }) {
  return (
    <span className="coin" style={{ fontSize: size }} aria-hidden="true">
      <Icon name="snowflake" size="0.72em" />
    </span>
  );
}
