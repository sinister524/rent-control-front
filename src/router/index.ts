import { createRouter, createWebHistory } from 'vue-router';
import DashboardView from '../views/DashboardView.vue';
import PropertiesView from '../views/PropertiesView.vue';
import MetersView from '../views/MetersView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'dashboard', component: DashboardView },
    { path: '/properties', name: 'properties', component: PropertiesView },
    { path: '/meters', name: 'meters', component: MetersView },
  ],
});
