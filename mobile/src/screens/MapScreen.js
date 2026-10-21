import { useWalk } from '../context/WalkContext';
import { useDogProfile } from '../context/DogProfileContext';
import { useNavigation } from '@react-navigation/native';
import ActiveWalkView from '../features/walk/components/ActiveWalkView';
import IdleWalkDashboard from '../features/walk/components/IdleWalkDashboard';
import { buildWalkTasks } from '../features/walk/walkDomain';

export default function MapScreen() {
  const navigation = useNavigation();
  const { dog } = useDogProfile();
  const { ready, status, error, session, position, dailyMeters, dailyPoints, isWalking, dailyGoalKm,
    startWalk, stopWalk, pauseWalk, resumeWalk, pedometerStatus, clearError } = useWalk();

  const endWalk = () => {
    stopWalk();
    navigation.navigate('Rewards');
  };

  if (isWalking) {
    return <ActiveWalkView
      dogName={dog.name}
      state={{ phase: status, mode: 'LIVE', steps: session.steps, distanceMeters: session.meters,
        path: session.path, position }}
      elapsedSeconds={session.seconds}
      tasks={buildWalkTasks({ steps: session.steps, elapsedSeconds: session.seconds, distanceMeters: session.meters })}
      pedometerStatus={pedometerStatus}
      locationStatus={status}
      error={error}
      onPause={pauseWalk}
      onResume={resumeWalk}
      onEnd={endWalk}
    />;
  }

  return <IdleWalkDashboard
    dogName={dog.name}
    todayStats={{ distanceKm: dailyMeters / 1000, minutes: Math.floor(session.seconds / 60), points: dailyPoints }}
    goalKm={dailyGoalKm}
    isInitializing={!ready}
    error={error}
    onStart={startWalk}
    onDismissError={clearError}
  />;
}
