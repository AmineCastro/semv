

import React, { useState, useEffect, useMemo } from 'react';
import type { Lot, MockData, Species, Srs, Role, NotificationType, Region, SeedStand } from '../types';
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

interface LotManagementProps {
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

const LotManagement: React.FC<LotManagementProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { lots: allLots, species, srs, regions, seedStands } = data;

    // This component now only manages lots from harvests (linked to seed stands)
    const harvestLots = useMemo(() => allLots.filter(lot => lot.seedStandId), [allLots]);

    const visibleLots = useMemo(() => {
        if (currentUserRole === 'Central SSP') {
            return harvestLots;
        }
        const srsId = srsIdMap[currentUserRole!];
        return harvestLots.filter(lot => lot.srsId === srsId);
    }, [harvestLots, currentUserRole]);

    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentLot, setCurrentLot] = useState<Partial<Lot> | null>(null);
    const [selectedGenus, setSelectedGenus] = useState<string>('');

    const { speciesMap, srsMap, genera, speciesByGenus, regionMap, seedStandMap } = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s]));
        const srsMap = new Map(srs.map(s => [s.id, s]));
        const regionMap = new Map(regions.map(r => [r.id, r]));
        const seedStandMap = new Map(seedStands.map(ss => [ss.id, ss]));
        const genera = [...new Set(species.map(s => s.genus))].sort();
        const speciesByGenus = new Map<string, Species[]>();
        species.forEach(s => {
            const list = speciesByGenus.get(s.genus) || [];
            list.push(s);
            speciesByGenus.set(s.genus, list);
        });
        return { speciesMap, srsMap, genera, speciesByGenus, regionMap, seedStandMap };
    }, [species, srs, regions, seedStands]);

    const filteredLots = useMemo(() => {
        return visibleLots.filter(lot => {
            const species = speciesMap.get(lot.speciesId);
            const srs = srsMap.get(lot.srsId);
            const seedStand = seedStandMap.get(lot.seedStandId!);
            const searchTermLower = searchTerm.toLowerCase();
            
            const matchesSearchTerm = (
                (lot.id || '').toLowerCase().includes(searchTermLower) ||
                (species && (species.commonName || '').toLowerCase().includes(searchTermLower)) ||
                (srs && (srs.name || '').toLowerCase().includes(searchTermLower)) ||
                (seedStand && (seedStand.name || '').toLowerCase().includes(searchTermLower))
            );
            
            const harvest = new Date(lot.harvestDate);
            const start = startDate ? new Date(startDate) : null;
            const end = endDate ? new Date(endDate) : null;
            if(start) start.setHours(0,0,0,0);
            if(end) end.setHours(23, 59, 59, 999);

            const matchesDate = (!start || harvest >= start) && (!end || harvest <= end);

            return matchesSearchTerm && matchesDate;
        });
    }, [visibleLots, searchTerm, startDate, endDate, speciesMap, srsMap, seedStandMap]);

    const handleOpenModal = (lot: Lot | null = null) => {
        if (lot) {
            const species = speciesMap.get(lot.speciesId);
            setSelectedGenus(species?.genus || '');
            setCurrentLot({ ...lot });
        } else {
            setSelectedGenus('');
            setCurrentLot({ harvestYear: new Date().getFullYear(), quantityKg: 0 });
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCurrentLot(null);
        setSelectedGenus('');
    };

    const handleSave = async () => {
        if (!currentLot) return;

        const getSpeciesAbbreviation = (scientificName: string): string => {
            if (!scientificName) return 'XX';
            const words = scientificName.split(' ');
            if (words.length > 1) {
                return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
            }
            return scientificName.substring(0, 2).toUpperCase();
        };

        const generateNewLotId = (): string => {
            if (!currentLot.harvestYear || !currentLot.speciesId || !currentLot.seedStandId) {
                alert('Veuillez renseigner l\'année de récolte, l\'espèce et le peuplement pour générer un ID.');
                return '';
            }
            const year = String(currentLot.harvestYear).slice(-2);
            const species = speciesMap.get(currentLot.speciesId);
            if (!species) { alert('Espèce non trouvée.'); return ''; }
            const speciesAbbr = getSpeciesAbbreviation(species.scientificName);
            const seedStand = seedStandMap.get(currentLot.seedStandId);
            if (!seedStand) { alert('Peuplement non trouvé.'); return ''; }
            const region = regionMap.get(seedStand.regionId);
            if (!region) { alert('Région du peuplement non trouvée.'); return ''; }
            const regionCode = region.code;
            const prefix = `${year}-${speciesAbbr}-${regionCode}`;
            let maxSeq = 0;
            allLots.forEach(lot => {
                if (lot.id.startsWith(prefix)) {
                    const seqStr = lot.id.split('-').pop();
                    const seq = seqStr ? parseInt(seqStr, 10) : 0;
                    if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
                }
            });
            const newSeq = (maxSeq + 1).toString().padStart(3, '0');
            return `${prefix}-${newSeq}`;
        };

        try {
            if (currentLot.id) {
                const { id, ...updates } = currentLot;
                await updateItem('lots', id, toSnakeCase(updates));
                showNotification({ type: 'success', message: 'Lot mis à jour avec succès.' });
            } else {
                const newId = generateNewLotId();
                if (!newId) return;
                const finalLot = { ...currentLot, id: newId };
                await addItem('lots', toSnakeCase(finalLot));
                showNotification({ type: 'success', message: 'Lot ajouté avec succès.' });
            }
            await reloadData();
            handleCloseModal();
        } catch (error) {
            console.error("Failed to save lot", error);
            showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde du lot.' });
        }
    };


    const handleDelete = async (id: string) => {
        if (window.confirm('Êtes-vous sûr de vouloir supprimer ce lot ? Attention, cela peut affecter les entrées en stock associées.')) {
            try {
                await deleteItem('lots', id);
                showNotification({ type: 'info', message: 'Lot supprimé.' });
                await reloadData();
            } catch (error) {
                console.error("Failed to delete lot", error);
                showNotification({ type: 'error', message: 'Erreur lors de la suppression du lot.' });
            }
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        const isNumber = (e.target as HTMLInputElement).type === 'number';

        setCurrentLot(prev => {
            if (!prev) return null;
            
            const parsedValue = isNumber ? (value === '' ? undefined : parseFloat(value)) : value;
            const updatedLot = { ...prev, [name]: parsedValue };
            
            if (name === 'harvestDate' && value) {
                updatedLot.harvestYear = new Date(value).getFullYear();
            }
            if (name === 'speciesId') {
                updatedLot.seedStandId = '';
            }
            return updatedLot;
        });
    };

    const handleGenusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedGenus(e.target.value);
        setCurrentLot(prev => prev ? { ...prev, speciesId: '', seedStandId: '' } : null);
    };
    
    const availableSeedStands = useMemo(() => {
        if (!currentLot?.speciesId) return [];
        return seedStands.filter(ss => ss.speciesId === currentLot.speciesId);
    }, [seedStands, currentLot?.speciesId]);

    const columns: Column<Lot>[] = [
        { Header: 'ID Lot', accessor: 'id' },
        { Header: 'Espèce', accessor: (row: Lot) => speciesMap.get(row.speciesId)?.commonName || 'N/A' },
        { Header: 'Peuplement', accessor: (row: Lot) => seedStandMap.get(row.seedStandId!)?.name || 'N/A' },
        { Header: 'Date Récolte', accessor: 'harvestDate' },
        { Header: 'Poids Brut Récolté (kg)', accessor: 'quantityKg' },
        { Header: 'SRS', accessor: (row: Lot) => srsMap.get(row.srsId)?.name || 'N/A' },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => {
                return (
                    <div className="flex space-x-2">
                        <button onClick={() => handleOpenModal(row)} className="text-blue-600 hover:text-blue-900" title="Modifier le lot">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
                        </button>
                        <button onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-900" title="Supprimer le lot">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        </button>
                    </div>
                )
            }
        }
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Gestion des Récoltes</h1>
            <Card>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-4 items-end">
                    <div className="sm:col-span-2 lg:col-span-2">
                        <label htmlFor="search" className="block text-sm font-medium text-slate-700">Rechercher</label>
                        <input
                            id="search"
                            type="text"
                            placeholder="ID, espèce, peuplement..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-2 grid grid-cols-2 gap-2">
                        <div>
                            <label htmlFor="startDate" className="block text-sm font-medium text-slate-700">De</label>
                            <input
                                id="startDate"
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                        </div>
                        <div>
                            <label htmlFor="endDate" className="block text-sm font-medium text-slate-700">À</label>
                            <input
                                id="endDate"
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                        </div>
                    </div>
                    <div className="sm:col-span-full md:col-span-2 lg:col-span-2">
                        <button 
                            onClick={() => handleOpenModal()}
                            className="w-full px-4 py-2 bg-sky-600 text-white rounded-md hover:bg-sky-700 transition-colors shadow focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2">
                            Ajouter une Récolte
                        </button>
                    </div>
                </div>
                <Table columns={columns} data={filteredLots} />
            </Card>

            {isModalOpen && currentLot && (
                <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={currentLot.id ? 'Modifier le Lot de Récolte' : 'Ajouter un Lot de Récolte'}>
                    <div className="space-y-4">
                         <div>
                            <label className="block text-sm font-medium text-slate-700">Genre</label>
                            <select value={selectedGenus} onChange={handleGenusChange} className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-sky-500 focus:border-sky-500 sm:text-sm rounded-md">
                                <option value="">Sélectionner un genre</option>
                                {genera.map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="speciesId" className="block text-sm font-medium text-slate-700">Espèce</label>
                            <select name="speciesId" value={currentLot.speciesId || ''} onChange={handleInputChange} disabled={!selectedGenus} className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-sky-500 focus:border-sky-500 sm:text-sm rounded-md disabled:bg-slate-50">
                                <option value="">Sélectionner une espèce</option>
                                {selectedGenus && speciesByGenus.get(selectedGenus)?.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}
                            </select>
                        </div>
                         <div>
                            <label htmlFor="seedStandId" className="block text-sm font-medium text-slate-700">Peuplement à graine</label>
                            <select name="seedStandId" value={currentLot.seedStandId || ''} onChange={handleInputChange} disabled={!currentLot.speciesId} className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-sky-500 focus:border-sky-500 sm:text-sm rounded-md disabled:bg-slate-50">
                                <option value="">Sélectionner un peuplement</option>
                                {availableSeedStands.map(s => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="srsId" className="block text-sm font-medium text-slate-700">SRS</label>
                            <select name="srsId" value={currentLot.srsId || ''} onChange={handleInputChange} className="mt-1 block w-full pl-3 pr-10 py-2 border-slate-300 focus:outline-none focus:ring-sky-500 focus:border-sky-500 sm:text-sm rounded-md">
                                <option value="">Sélectionner un SRS</option>
                                {data.srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="harvestDate" className="block text-sm font-medium text-slate-700">Date de récolte</label>
                            <input type="date" name="harvestDate" value={currentLot.harvestDate || ''} onChange={handleInputChange} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"/>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="numberOfBags" className="block text-sm font-medium text-slate-700">Nombre de sacs</label>
                                <input type="number" name="numberOfBags" value={currentLot.numberOfBags || ''} onChange={handleInputChange} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"/>
                            </div>
                            <div>
                                <label htmlFor="quantityKg" className="block text-sm font-medium text-slate-700">Poids Brut Récolté (kg)</label>
                                <input type="number" name="quantityKg" value={currentLot.quantityKg || ''} onChange={handleInputChange} className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm"/>
                            </div>
                        </div>
                        <div className="flex justify-end space-x-3 pt-4">
                            <button onClick={handleCloseModal} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300">Annuler</button>
                            <button onClick={handleSave} className="px-4 py-2 bg-sky-600 text-white rounded-md hover:bg-sky-700">Sauvegarder</button>
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
};

export default LotManagement;