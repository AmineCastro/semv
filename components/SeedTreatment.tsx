

import React, { useState, useMemo } from 'react';
import type { MockData, SeedTreatment, Lot, Role, NotificationType } from '../types';
import Card from './shared/Card';
import Spinner from './shared/Spinner';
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

interface SeedTreatmentProps {
    data: MockData;
    reloadData: () => Promise<void>;
    currentUserRole: Role;
    showNotification: (notification: NotificationType) => void;
}

const srsIdMap: { [key: string]: string } = {
    'SRS Azrou': 'srs-01',
    'SRS Sidi Amira': 'srs-02',
    'SRS Chefchaouen': 'srs-03',
    'SRS Marrakech': 'srs-04',
};

const SeedTreatment: React.FC<SeedTreatmentProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { seedTreatments: allTreatments, lots } = data;
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState<Partial<SeedTreatment> | null>(null);

    const lotMap = useMemo(() => new Map(lots.map(lot => [lot.id, lot])), [lots]);

    const availableLots = useMemo(() => {
        // Only show lots that belong to the current user's station to prevent creating
        // treatments for lots that are not visible to them.
        if (currentUserRole === 'Central SSP') {
            return [...lots].sort((a, b) => a.id.localeCompare(b.id));
        }
        
        const userSrsId = currentUserRole ? srsIdMap[currentUserRole] : null;
        if (!userSrsId) {
            return [];
        }
        
        return lots.filter(lot => lot.srsId === userSrsId).sort((a, b) => a.id.localeCompare(b.id));
    }, [lots, currentUserRole]);
    
    const visibleTreatments = useMemo(() => {
        if (currentUserRole === 'Central SSP') {
            return allTreatments;
        }
        const srsId = srsIdMap[currentUserRole!];
        if (!srsId) return [];
        const relevantLotIds = new Set(lots.filter(lot => lot.srsId === srsId).map(lot => lot.id));
        return allTreatments.filter(treatment => relevantLotIds.has(treatment.lotId));
    }, [allTreatments, lots, currentUserRole]);

    const filteredTreatments = useMemo(() => {
        return visibleTreatments.filter(treatment => {
            const searchTermLower = searchTerm.toLowerCase();
            const lot = lotMap.get(treatment.lotId);

            const matchesSearch = (
                treatment.lotId.toLowerCase().includes(searchTermLower) ||
                treatment.treatmentType.toLowerCase().includes(searchTermLower) ||
                (treatment.operator && treatment.operator.toLowerCase().includes(searchTermLower)) ||
                treatment.status.toLowerCase().includes(searchTermLower)
            );

            const treatmentStart = new Date(treatment.startDate);
            const start = startDate ? new Date(startDate) : null;
            const end = endDate ? new Date(endDate) : null;
             if(start) start.setHours(0,0,0,0);
            if(end) end.setHours(23, 59, 59, 999);

            const matchesDate = (!start || treatmentStart >= start) && (!end || treatmentStart <= end);
            
            return matchesSearch && matchesDate;
        });
    }, [visibleTreatments, searchTerm, startDate, endDate, lotMap]);

    const handleOpenModal = (treatment: SeedTreatment | null = null) => {
        setCurrentItem(treatment ? { ...treatment } : { status: 'Planifié', treatmentType: 'Trempage' });
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCurrentItem(null);
    };

    const handleSave = async () => {
        if (!currentItem || !currentItem.lotId || !currentItem.startDate || !currentItem.endDate) {
            showNotification({ type: 'error', message: 'Veuillez remplir tous les champs obligatoires.'});
            return;
        }

        try {
            if (currentItem.id) {
                const { id, ...updates } = currentItem;
                await updateItem('seedTreatments', id, toSnakeCase(updates));
                showNotification({ type: 'success', message: 'Traitement mis à jour avec succès.'});
            } else {
                const newItem = { ...currentItem, id: `treat-${Date.now()}-${Math.random().toString(16).slice(2)}` };
                await addItem('seedTreatments', toSnakeCase(newItem));
                showNotification({ type: 'success', message: 'Traitement ajouté avec succès.'});
            }
            await reloadData();
            handleCloseModal();
        } catch(error) {
            console.error("Failed to save treatment", error);
            showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde du traitement.'});
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Êtes-vous sûr de vouloir supprimer ce traitement ?')) {
            try {
                await deleteItem('seedTreatments', id);
                showNotification({ type: 'info', message: 'Traitement supprimé.'});
                await reloadData();
            } catch(error) {
                console.error("Failed to delete treatment", error);
                showNotification({ type: 'error', message: 'Erreur lors de la suppression du traitement.'});
            }
        }
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setCurrentItem(prev => prev ? { ...prev, [name]: value } : null);
    };

    const columns: Column<SeedTreatment>[] = [
        { Header: 'ID Lot', accessor: 'lotId' },
        { Header: 'Type Traitement', accessor: 'treatmentType' },
        { Header: 'Date Début', accessor: 'startDate' },
        { Header: 'Date Fin', accessor: 'endDate' },
        { Header: 'Opérateur', accessor: 'operator' },
        { 
            Header: 'Statut', 
            accessor: 'status',
            Cell: ({ value }) => {
                const statusColor = {
                    'Planifié': 'bg-blue-100 text-blue-800',
                    'En cours': 'bg-yellow-100 text-yellow-800',
                    'Terminé': 'bg-rose-100 text-rose-800',
                }[value] || 'bg-slate-100 text-slate-800';
                return <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColor}`}>{value}</span>;
            }
        },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <div className="flex space-x-2">
                    <button onClick={() => handleOpenModal(row)} className="text-blue-600 hover:text-blue-900" title="Modifier">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                    </button>
                    <button onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-900" title="Supprimer">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                    </button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Traitement des Semences</h1>

            <Card>
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 items-end">
                    <div className="md:col-span-2">
                         <label htmlFor="search" className="sr-only">Rechercher</label>
                         <input
                            id="search"
                            type="text"
                            placeholder="Rechercher par Lot, Type, Opérateur..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                             <label htmlFor="startDate" className="block text-sm font-medium text-slate-700">De</label>
                             <input
                                id="startDate"
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                        </div>
                        <div>
                            <label htmlFor="endDate" className="block text-sm font-medium text-slate-700">À</label>
                            <input
                                id="endDate"
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                        </div>
                    </div>
                    <button 
                        onClick={() => handleOpenModal()}
                        className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700 transition-colors shadow focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2">
                        Nouveau Traitement
                    </button>
                </div>
                <Table columns={columns} data={filteredTreatments} />
            </Card>
            
            {isModalOpen && currentItem && (
                 <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={currentItem.id ? 'Modifier le Traitement' : 'Nouveau Traitement'}>
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="lotId" className="block text-sm font-medium text-slate-700">Lot</label>
                            <select
                                name="lotId"
                                value={currentItem.lotId || ''}
                                onChange={handleInputChange}
                                disabled={!!currentItem.id}
                                className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-rose-500 focus:border-rose-500 sm:text-sm rounded-md disabled:bg-slate-100 disabled:cursor-not-allowed"
                            >
                                <option value="">Sélectionner un lot</option>
                                {availableLots.map(lot => <option key={lot.id} value={lot.id}>{lot.id}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="treatmentType" className="block text-sm font-medium text-slate-700">Type de traitement</label>
                            <select name="treatmentType" value={currentItem.treatmentType || ''} onChange={handleInputChange} className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-rose-500 focus:border-rose-500 sm:text-sm rounded-md">
                                <option>Trempage</option>
                                <option>Stratification à froid</option>
                                <option>Scarification mécanique</option>
                                <option>Traitement fongicide</option>
                            </select>
                        </div>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="startDate" className="block text-sm font-medium text-slate-700">Date Début</label>
                                <input type="date" name="startDate" value={currentItem.startDate || ''} onChange={handleInputChange} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"/>
                            </div>
                             <div>
                                <label htmlFor="endDate" className="block text-sm font-medium text-slate-700">Date Fin</label>
                                <input type="date" name="endDate" value={currentItem.endDate || ''} onChange={handleInputChange} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"/>
                            </div>
                        </div>
                         <div>
                            <label htmlFor="operator" className="block text-sm font-medium text-slate-700">Opérateur</label>
                            <input type="text" name="operator" value={currentItem.operator || ''} onChange={handleInputChange} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"/>
                        </div>
                         <div>
                            <label htmlFor="status" className="block text-sm font-medium text-slate-700">Statut</label>
                            <select name="status" value={currentItem.status} onChange={handleInputChange} className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-rose-500 focus:border-rose-500 sm:text-sm rounded-md">
                               <option>Planifié</option>
                               <option>En cours</option>
                               <option>Terminé</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="observations" className="block text-sm font-medium text-slate-700">Observations</label>
                            <textarea name="observations" value={currentItem.observations || ''} onChange={handleInputChange} rows={3} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"></textarea>
                        </div>
                         <div className="flex justify-end space-x-3 pt-4">
                            <button onClick={handleCloseModal} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300">Annuler</button>
                            <button onClick={handleSave} className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700">Sauvegarder</button>
                        </div>
                    </div>
                 </Modal>
            )}
        </div>
    );
};

export default SeedTreatment;