import WalkMap from '../../../components/WalkMap';

export default function MapViewContainer({ currentPosition, path = [], mode = 'IDLE', height = 200, expanded = false }) {
  return <WalkMap position={currentPosition} path={path} height={height}
    active={expanded} paused={mode === 'PAUSED'} />;
}
