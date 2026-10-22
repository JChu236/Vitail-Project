import { registerRootComponent } from 'expo';
// Registers the background walk-tracking and check-in timer tasks before the app starts.
import './src/tasks/walkLocationTask';
import './src/tasks/checkinLocationTask';
import App from './App';

registerRootComponent(App);
