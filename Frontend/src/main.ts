import { createApp } from 'vue'
import { createRouter, createWebHistory, Router} from 'vue-router';
import axios from 'axios';


// Configurazione CSRF automatica su tutte le richieste state-changing (Double Submit Cookie)
axios.defaults.withCredentials = true;
axios.defaults.xsrfCookieName = 'studibo_csrf';
axios.defaults.xsrfHeaderName = 'X-CSRF-Token';
axios.get('/api/auth/csrf-token').catch(() => {});


import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import './style.css'


import App from './App.vue'
import Home from './pages/Home.vue';
import Login from './pages/Login.vue';
import Profilo from './pages/Profilo.vue';
import PassDimenticata from './pages/PassDimenticata.vue';
import Registrazione from './pages/Registrazione.vue';
import Studente from './pages/Studente.vue';
import Tutor from './pages/Tutor.vue';
import Admin from './pages/Admin.vue';
import Servizi from './pages/Servizi.vue';
import NotFound from './pages/NotFound.vue';
import { auth } from './stores/auth';


const router: Router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Home },
    { path: '/login', component: Login },
    { path: '/registrazione', component: Registrazione },
    { path: '/profilo', component: Profilo },
    { path: '/studente', component: Studente },
    { path: '/tutor', component: Tutor },
    { path: '/admin', component: Admin, meta: { requiresAdmin: true } },
    { path: '/servizi', component: Servizi, meta: { requiresAuth: true } },
    { path: '/pass_dimenticata', component: PassDimenticata },
    { path: "/:pathMatch(.*)*", component: NotFound } 
  ]
})

// Guardia lato client (solo UX; l'autorizzazione effettiva è sempre verificata lato server)
router.beforeEach(async (to) => {
  if (to.meta.requiresAdmin || to.meta.requiresAuth) {
    if (!auth.isLoggedIn) {
      await auth.checkAuth();
    }
    if (!auth.isLoggedIn) {
      return '/login';
    }
    if (to.meta.requiresAdmin && auth.utente?.Ruolo !== 'admin') {
      return '/';
    }
  }
});

createApp(App)
.use(router)
.mount("#app")