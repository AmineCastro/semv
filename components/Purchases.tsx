import React, { useState, useMemo, useEffect } from 'react';
import type { MockData, Role, NotificationType, Prestataire, PublicContract, ContractStatus, OrdreService, ReceptionMarche, Decompte } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
import { addItem, updateItem, deleteItem } from '../services/apiService';

// A simple utility to convert object keys to snake_case for Supabase compatibility.
const toSnakeCase = (obj: any) => {
    if (typeof obj !== 'object' || obj === null) {
        return obj;
    }
    const newObj: any = {};
    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
            newObj[snakeKey] = obj[key];
        }
    }
    return newObj;
};


interface PurchasesProps {
    data: MockData;
    reloadData: () => Promise<void>;
    currentUserRole: Role;
    showNotification: (notification: NotificationType) => void;
}

const Purchases: React.FC<PurchasesProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { publicContracts, prestataires } = data;
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState<Partial<PublicContract> | null>(null);
    const [activeTab, setActiveTab] = useState('Identification');

    const prestataireMap = useMemo(() => new Map(prestataires.map(p => [p.id, p.name])), [prestataires]);

    const filteredContracts = useMemo(() => {
        return publicContracts.filter(c => {
            const term = searchTerm.toLowerCase();
            const prestataireName = c.prestataireId ? (prestataireMap.get(c.prestataireId) || '').toLowerCase() : '';
            return c.id.toLowerCase().includes(term) ||
                   c.numeroMarche.toLowerCase().includes(term) ||
                   c.objet.toLowerCase().includes(term) ||
                   prestataireName.includes(term);
        });
    }, [publicContracts, searchTerm, prestataireMap]);

    const handleOpenModal = (item: PublicContract | null = null) => {
        if (item) {
            setCurrentItem({ ...item });
        } else {
            const today = new Date().toISOString().split('T')[0];
            setCurrentItem({
                id: `DOSSIER-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
                dateCreation: today,
                statut: 'Procédure Lancée',
                type: 'Marché',
                nature: 'Services',
                montant: 0,
                montantContractuel: 0,
            });
        }
        setActiveTab('Identification');
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCurrentItem(null);
    };

    const handleSave = async () => {
        if (!currentItem) return;
        try {
            const isEditing = publicContracts.some(c => c.id === currentItem.id);
            if (isEditing) {
                const { id, ...updates } = currentItem;
                await updateItem('publicContracts', id!, toSnakeCase(updates));
                showNotification({ type: 'success', message: 'Marché mis à jour.' });
            } else {
                await addItem('publicContracts', toSnakeCase(currentItem));
                showNotification({ type: 'success', message: 'Nouveau marché créé.' });
            }
            await reloadData();
            handleCloseModal();
        } catch (error) {
            console.error("Failed to save contract", error);
            showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde.' });
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer ce dossier ?")) {
            try {
                await deleteItem('publicContracts', id);
                showNotification({ type: 'info', message: 'Dossier supprimé.' });
                await reloadData();
            } catch (error) {
                showNotification({ type: 'error', message: 'Erreur lors de la suppression.' });
            }
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const isNumber = type === 'number';
        setCurrentItem(prev => prev ? { ...prev, [name]: isNumber ? parseFloat(value) || 0 : value } : null);
    };

    const renderStatusBadge = (status: ContractStatus) => {
        const colorClasses = {
            'Payé': 'bg-green-100 text-green-800',
            'En Cours d\'Exécution': 'bg-yellow-100 text-yellow-800',
            'Procédure Lancée': 'bg-blue-100 text-blue-800',
            'Annulé': 'bg-red-100 text-red-800',
        }[status] || 'bg-gray-100 text-gray-800';
        return <span className={`px-3 py-1 text-xs font-semibold rounded-full ${colorClasses}`}>{status}</span>;
    };

    const columns: Column<PublicContract>[] = [
        { Header: 'Réf. Interne', accessor: 'id' },
        { Header: 'N° Marché / BC', accessor: 'numeroMarche' },
        { Header: 'Objet', accessor: 'objet' },
        { Header: 'Prestataire', accessor: (row) => row.prestataireId ? prestataireMap.get(row.prestataireId) : 'N/A' },
        { Header: 'Montant (MAD)', accessor: 'montant', Cell: ({ value }) => value.toLocaleString('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
        { Header: 'Statut', accessor: 'statut', Cell: ({ value }) => renderStatusBadge(value) },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <button onClick={() => handleOpenModal(row)} className="text-sky-600 hover:underline font-semibold">
                    Gérer
                </button>
            )
        }
    ];

    const TABS = ['Identification', 'Passation', 'Soumissionnaires', 'Contractualisation', 'Execution'];

    return (
        <div className="space-y-6 bg-white p-6 rounded-lg shadow-sm">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-slate-800">Liste des Marchés et Bons de Commande</h1>
                <div className="flex items-center gap-4">
                    <input
                        type="text"
                        placeholder="Rechercher..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="px-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <button onClick={() => handleOpenModal()} className="px-5 py-2 bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700 shadow">
                        + Nouveau
                    </button>
                </div>
            </div>
            <Table columns={columns} data={filteredContracts} />

            {isModalOpen && currentItem && (
                <Modal isOpen={isModalOpen} onClose={handleCloseModal} title="Nouveau Marché / BC">
                    <div className="flex flex-col h-[75vh]">
                        <div className="border-b border-slate-200">
                            <nav className="flex space-x-6">
                                {TABS.map(tab => (
                                    <button
                                        key={tab}
                                        onClick={() => setActiveTab(tab)}
                                        className={`py-3 px-1 text-sm font-medium transition-colors ${activeTab === tab ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        {tab}
                                    </button>
                                ))}
                            </nav>
                        </div>
                        <div className="flex-grow overflow-y-auto p-6 bg-slate-50">
                            {activeTab === 'Identification' && <TabIdentification item={currentItem} onChange={handleInputChange} prestataires={prestataires} />}
                            {activeTab === 'Passation' && <TabPassation item={currentItem} onChange={handleInputChange} />}
                            {activeTab === 'Soumissionnaires' && <TabSoumissionnaires />}
                            {activeTab === 'Contractualisation' && <TabContractualisation item={currentItem} onChange={handleInputChange} prestataires={prestataires} />}
                            {activeTab === 'Execution' && <TabExecution contract={currentItem} data={data} reloadData={reloadData} showNotification={showNotification} />}
                        </div>
                        <div className="flex justify-end p-4 border-t bg-white">
                            <button onClick={handleCloseModal} className="px-5 py-2 mr-3 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300 font-semibold">Annuler</button>
                            <button onClick={handleSave} className="px-5 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-semibold">Enregistrer</button>
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
};

// --- STYLED INPUT COMPONENTS ---
const FormInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label: string }> = ({ label, ...props }) => (
    <div>
        <label className="block text-sm font-medium text-slate-500 mb-1">{label}</label>
        <input {...props} className="w-full px-3 py-2 bg-slate-200 text-slate-800 rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500" />
    </div>
);
const FormDateInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label: string }> = ({ label, ...props }) => (
    <div className="relative">
        <label className="block text-sm font-medium text-slate-500 mb-1">{label}</label>
        <input {...props} type="date" className="w-full px-3 py-2 bg-slate-200 text-slate-800 rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500" />
    </div>
);
const FormSelect: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }> = ({ label, children, ...props }) => (
     <div>
        <label className="block text-sm font-medium text-slate-500 mb-1">{label}</label>
        <select {...props} className="w-full px-3 py-2 bg-slate-200 text-slate-800 rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500">
            {children}
        </select>
    </div>
);
const FormTextArea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }> = ({ label, ...props }) => (
    <div>
        <label className="block text-sm font-medium text-slate-500 mb-1">{label}</label>
        <textarea {...props} className="w-full px-3 py-2 bg-slate-200 text-slate-800 rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500" />
    </div>
);


// --- TAB COMPONENTS ---
const TabIdentification: React.FC<{ item: Partial<PublicContract>, onChange: any, prestataires: Prestataire[] }> = ({ item, onChange }) => (
    <div className="space-y-6">
        <h3 className="text-lg font-semibold text-slate-700">1. Identification du Marché / BC</h3>
        <div className="grid grid-cols-1 gap-6">
            <FormTextArea label="Objet" name="objet" value={item.objet || ''} onChange={onChange} rows={3} />
        </div>
        <div className="grid grid-cols-2 gap-6">
            <FormInput label="Référence Interne Dossier" name="id" value={item.id || ''} readOnly className="bg-slate-100 cursor-not-allowed"/>
            <FormInput label="N° Marché / BC (Officiel)" name="numeroMarche" value={item.numeroMarche || ''} onChange={onChange}/>
            <FormSelect label="Type" name="type" value={item.type || ''} onChange={onChange}>
                <option>Marché</option>
                <option>Bon de Commande</option>
            </FormSelect>
            <FormInput label="Nature" name="nature" value={item.nature || ''} onChange={onChange}/>
            <FormSelect label="Statut Global" name="statut" value={item.statut || ''} onChange={onChange}>
                <option>Procédure Lancée</option>
                <option>En Cours d'Exécution</option>
                <option>Payé</option>
                <option>Annulé</option>
            </FormSelect>
            <FormDateInput label="Date Création Dossier" name="dateCreation" value={item.dateCreation || ''} onChange={onChange}/>
        </div>
    </div>
);

const TabPassation: React.FC<{ item: Partial<PublicContract>, onChange: any }> = ({ item, onChange }) => (
    <div className="space-y-6">
        <h3 className="text-lg font-semibold text-slate-700">2. Données de Passation</h3>
        <div className="grid grid-cols-2 gap-6">
            <FormInput label="Mode de passation" name="modePassation" value={item.modePassation || ''} onChange={onChange}/>
            <FormInput label="Base légale / Réf. documentaire" name="refDocumentaire" value={item.refDocumentaire || ''} onChange={onChange}/>
            <FormDateInput label="Date de lancement (publication)" name="dateLancement" value={item.dateLancement || ''} onChange={onChange}/>
            <FormDateInput label="Date limite dépot offres" name="dateLimiteOffres" value={item.dateLimiteOffres || ''} onChange={onChange}/>
        </div>
    </div>
);

const TabSoumissionnaires = () => (
    <div className="space-y-6">
        <h3 className="text-lg font-semibold text-slate-700">3. Soumissionnaires</h3>
        <p className="text-slate-500">La gestion des soumissionnaires sera disponible dans une future mise à jour.</p>
    </div>
);

const TabContractualisation: React.FC<{ item: Partial<PublicContract>, onChange: any, prestataires: Prestataire[] }> = ({ item, onChange, prestataires }) => (
     <div className="space-y-6">
        <h3 className="text-lg font-semibold text-slate-700">5. Contractualisation</h3>
        <div className="grid grid-cols-2 gap-6">
            <FormSelect label="Prestataire Attributaire" name="prestataireId" value={item.prestataireId || ''} onChange={onChange}>
                <option value="">Sélectionner...</option>
                {prestataires.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </FormSelect>
            <FormInput label="Montant Contractuel (MAD)" name="montantContractuel" type="number" value={item.montantContractuel || 0} onChange={onChange}/>
            <FormDateInput label="Date d'Attribution" name="dateAttribution" value={item.dateAttribution || ''} onChange={onChange}/>
            <FormDateInput label="Date de Notification" name="dateNotification" value={item.dateNotification || ''} onChange={onChange}/>
            <FormDateInput label="Date de Démarrage" name="dateDemarrage" value={item.dateDemarrage || ''} onChange={onChange}/>
            <FormDateInput label="Date de Fin" name="dateFin" value={item.dateFin || ''} onChange={onChange}/>
            <FormInput label="Période de Garantie (jours)" name="periodeGarantie" type="number" value={item.periodeGarantie || 0} onChange={onChange}/>
        </div>
    </div>
);

const TabExecution: React.FC<{ contract: Partial<PublicContract>, data: MockData, reloadData: () => Promise<void>, showNotification: (n: NotificationType) => void }> = ({ contract, data, reloadData, showNotification }) => {
    
    const executionData = useMemo(() => {
        const os = data.ordresService.filter(o => o.contractId === contract.id);
        const receptions = data.receptionsMarche.filter(r => r.contractId === contract.id);
        const decomptes = data.decomptes.filter(d => d.contractId === contract.id);
        const resteAPayer = (contract.montantContractuel || 0) - decomptes.filter(d => d.statut === 'Payé').reduce((sum, d) => sum + d.montant, 0);
        return { os, receptions, decomptes, resteAPayer };
    }, [data, contract.id, contract.montantContractuel]);

    // This tab would need its own state for adding new items, which is complex for this context.
    // For now, we'll just display the data. "Ajouter" buttons will be for show.
    
    return (
        <div className="space-y-8">
            <ExecutionSection title="6. Ordres de Service" items={executionData.os} renderItem={(item: OrdreService) => `${item.dateOS}: ${item.objet}`} />
            <ExecutionSection title="7. Réceptions" items={executionData.receptions} renderItem={(item: ReceptionMarche) => `${item.dateReception}: ${item.description} (${item.montant.toLocaleString()} MAD)`} />
            <ExecutionSection title="8. Décomptes et Paiements" items={executionData.decomptes} renderItem={(item: Decompte) => `${item.numeroDecompte} - ${item.montant.toLocaleString()} MAD (Statut: ${item.statut})`} />
            <div className="text-right font-bold text-lg text-slate-700">
                Reste à payer: {executionData.resteAPayer.toLocaleString('fr-MA', { minimumFractionDigits: 2 })} MAD
            </div>
        </div>
    );
};

const ExecutionSection: React.FC<{ title: string, items: any[], renderItem: (item: any) => string }> = ({ title, items, renderItem }) => (
    <div>
        <h3 className="text-lg font-semibold text-slate-700 mb-3 pb-2 border-b">{title}</h3>
        <button className="mb-4 px-4 py-1.5 bg-slate-200 text-slate-700 text-sm font-semibold rounded-md hover:bg-slate-300">+ Ajouter</button>
        {items.length > 0 ? (
            <ul className="space-y-2 text-sm">
                {items.map(item => (
                    <li key={item.id} className="p-2 bg-white rounded border">{renderItem(item)}</li>
                ))}
            </ul>
        ) : (
            <p className="text-sm text-slate-500">Aucun élément.</p>
        )}
    </div>
);


export default Purchases;