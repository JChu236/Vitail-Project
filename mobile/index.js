import { registerRootComponent } from 'expo';
// Registers the background walk-tracking task before the app starts.
import './src/tasks/walkLocationTask';
import App from './App';

registerRootComponent(App);
