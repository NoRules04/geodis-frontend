import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FlashProvider } from './context/FlashContext';

import Layout from './components/Layout';
import Spinner from './components/Spinner';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';

import ClientsListe from './pages/clients/Liste';
import ClientForm from './pages/clients/Form';

import ArticlesListe from './pages/articles/Liste';
import ArticleForm from './pages/articles/Form';

import UtilisateursListe from './pages/utilisateurs/Liste';
import UtilisateurForm from './pages/utilisateurs/Form';

import EntrepotsListe from './pages/entrepots/Liste';
import EntrepotForm from './pages/entrepots/Form';
import EntrepotDetail from './pages/entrepots/Detail';

import PreReceptionListe from './pages/prereception/Liste';
import PreReceptionForm from './pages/prereception/Form';

import ReceptionListe from './pages/reception/Liste';
import ReceptionScan from './pages/reception/Scan';

import ManipulationListe from './pages/manipulation/Liste';
import PlacementListe from './pages/placement/Liste';
import PlacementDetail from './pages/placement/Detail';
import RegulationListe from './pages/regulation/Liste';

import TransfertListe from './pages/transfert/Liste';
import TransfertForm from './pages/transfert/Form';

import SortieListe   from './pages/sortie/Liste';
import SortiePicking from './pages/sortie/Picking';

import RapportsIndex from './pages/rapports/Index';
import RapportStock from './pages/rapports/Stock';
import RapportReceptions from './pages/rapports/Receptions';
import RapportTransferts from './pages/rapports/Transferts';

function ProtectedRoute({ children }) {
    const { user, loading } = useAuth();
    if (loading) return <Spinner />;
    if (!user) return <Navigate to="/login" replace />;
    return children;
}

// Routes réservées aux responsables (admin)
function AdminRoute({ children }) {
    const { user, loading } = useAuth();
    if (loading) return <Spinner />;
    if (!user) return <Navigate to="/login" replace />;
    if (user.role !== 'responsable') return <Navigate to="/" replace />;
    return children;
}

function AppRoutes() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                {/* ── Accessible à tous ── */}
                <Route path="/" element={<Dashboard />} />

                <Route path="/reception" element={<PreReceptionListe />} />
                <Route path="/reception/ajouter" element={<PreReceptionForm />} />
                <Route path="/reception/modifier/:id" element={<PreReceptionForm />} />
                <Route path="/reception/scan/:id" element={<ReceptionScan />} />
                <Route path="/receptions" element={<ReceptionListe />} />
                <Route path="/receptions/scan/:id" element={<ReceptionScan />} />

                <Route path="/stock" element={<PlacementListe />} />
                <Route path="/stock/:id" element={<PlacementDetail />} />
                <Route path="/manipulation-reception" element={<ManipulationListe />} />
                <Route path="/regulation-stock" element={<RegulationListe />} />

                <Route path="/transfert" element={<TransfertListe />} />
                <Route path="/transfert/ajouter" element={<TransfertForm />} />
                <Route path="/sortie" element={<SortieListe />} />
                <Route path="/sortie/:id_commande/picking" element={<SortiePicking />} />

                {/* ── Responsable (admin) uniquement ── */}
                <Route path="/clients" element={<AdminRoute><ClientsListe /></AdminRoute>} />
                <Route path="/clients/ajouter" element={<AdminRoute><ClientForm /></AdminRoute>} />
                <Route path="/clients/modifier/:id" element={<AdminRoute><ClientForm /></AdminRoute>} />

                <Route path="/articles" element={<AdminRoute><ArticlesListe /></AdminRoute>} />
                <Route path="/articles/ajouter" element={<AdminRoute><ArticleForm /></AdminRoute>} />
                <Route path="/articles/modifier/:id" element={<AdminRoute><ArticleForm /></AdminRoute>} />

                <Route path="/utilisateurs" element={<AdminRoute><UtilisateursListe /></AdminRoute>} />
                <Route path="/utilisateurs/ajouter" element={<AdminRoute><UtilisateurForm /></AdminRoute>} />
                <Route path="/utilisateurs/modifier/:id" element={<AdminRoute><UtilisateurForm /></AdminRoute>} />

                <Route path="/entrepots" element={<AdminRoute><EntrepotsListe /></AdminRoute>} />
                <Route path="/entrepots/ajouter" element={<AdminRoute><EntrepotForm /></AdminRoute>} />
                <Route path="/entrepots/:id" element={<AdminRoute><EntrepotDetail /></AdminRoute>} />

                <Route path="/rapports" element={<AdminRoute><RapportsIndex /></AdminRoute>} />
                <Route path="/rapports/stock" element={<AdminRoute><RapportStock /></AdminRoute>} />
                <Route path="/rapports/receptions" element={<AdminRoute><RapportReceptions /></AdminRoute>} />
                <Route path="/rapports/transferts" element={<AdminRoute><RapportTransferts /></AdminRoute>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <FlashProvider>
                    <AppRoutes />
                </FlashProvider>
            </AuthProvider>
        </BrowserRouter>
    );
}
