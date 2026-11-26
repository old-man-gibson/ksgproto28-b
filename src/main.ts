import { mount } from 'svelte';
import App from './ui/App.svelte';
import { boot } from './ui/game.svelte';
import { initLogPlace } from './ui/logPlace.svelte';
import { initTheme } from './ui/theme.svelte';
import './ui/tokens.css';

initTheme();
initLogPlace();
mount(App, { target: document.getElementById('app')! });
void boot();
