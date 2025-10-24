

import React, { useState, useEffect, useMemo } from 'react';
import type { MockData, SeedRequest, Species, Role, NotificationType, Prestataire, Srs, SeedRequestItem } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
import { addItem, addItems, updateItem, deleteItem, deleteItems } from '../services/apiService';

const toSnakeCase = (obj: any) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    const newObj: any = {};
    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
            newObj[snakeKey] = obj[key];
        }
    }
    return newObj;
};

interface SeedNeedsProps {
    data: MockData;
    reloadData: () => Promise<void>;
    currentUserRole: Role;
    showNotification: (notification: NotificationType) => void;
}

const srsInfoMap: { [key: string]: { province: string, dranef: string } } = {
    'SRS Azrou': { province: 'Ifrane', dranef: 'Fès-Meknès' },
    'SRS Sidi Amira': { province: 'Essaouira', dranef: 'Marrakech-Safi' },
    'SRS Chefchaouen': { province: 'Chefchaouen', dranef: 'Tanger-Tétouan-Al Hoceïma' },
    'SRS Marrakech': { province: 'Marrakech', dranef: 'Marrakech-Safi' },
};

const DRANEFS = [
    "Béni Mellal-Khénifra",
    "Dakhla-Oued Ed-Dahab",
    "Drâa-Tafilalet",
    "Guelmim-Oued Noun",
    "L'Oriental",
    "Laâyoune-Sakia El Hamra",
    "Marrakech-Safi",
    "Rabat-Salé-Kénitra",
    "Souss-Massa",
    "Tanger-Tétouan-Al Hoceïma",
].sort();

interface RequestFormState extends Partial<SeedRequest> {
    items: (Partial<SeedRequestItem> & { localId: number, genus?: string })[];
}

const SeedNeeds: React.FC<SeedNeedsProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { seedRequests: allRequests, species, prestataires, srs, seedRequestItems } = data;
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState<RequestFormState | null>(null);
    
    const { speciesMap, genera, speciesByGenus, prestataireMap } = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s]));
        const genera = [...new Set(species.map(s => s.genus))].sort();
        const speciesByGenus = new Map<string, Species[]>();
        species.forEach(s => {
            const list = speciesByGenus.get(s.genus) || [];
            list.push(s);
            speciesByGenus.set(s.genus, list);
        });
        const prestataireMap = new Map(prestataires.map(p => [p.id, p.name]));
        return { speciesMap, genera, speciesByGenus, prestataireMap };
    }, [species, prestataires]);

    const visibleRequests = useMemo(() => {
        if (currentUserRole === 'Central SSP') {
            return allRequests;
        }
        const roleInfo = srsInfoMap[currentUserRole!];
        if (!roleInfo) return [];
        return allRequests.filter(req => req.dranef === roleInfo.dranef);
    }, [allRequests, currentUserRole]);
    
    const filteredRequests = useMemo(() => {
        return visibleRequests.filter(req => {
            const searchTermLower = searchTerm.toLowerCase();
            const beneficiary = req.beneficiaryType === 'Entrepreneur' ? (prestataireMap.get(req.prestataireId!) || '') : (req.beneficiaryName || req.beneficiaryType);
            const hasMatchingSpecies = seedRequestItems.some(item => item.seedRequestId === req.id && speciesMap.get(item.speciesId)?.commonName.toLowerCase().includes(searchTermLower));

            return (
                req.id.toLowerCase().includes(searchTermLower) ||
                req.dranef.toLowerCase().includes(searchTermLower) ||
                beneficiary.toLowerCase().includes(searchTermLower) ||
                (req.supplyContract || '').toLowerCase().includes(searchTermLower) ||
                hasMatchingSpecies
            );
        });
    }, [visibleRequests, searchTerm, speciesMap, seedRequestItems, prestataireMap]);

    const handleOpenModal = (req: SeedRequest | null = null) => {
        if(req) {
            const items = seedRequestItems
                .filter(item => item.seedRequestId === req.id)
                .map(item => {
                    const species = speciesMap.get(item.speciesId);
                    return { ...item, localId: Math.random(), genus: species?.genus };
                });
            setCurrentItem({ ...req, items });
        } else {
            const newItem: RequestFormState = { 
                status: 'Nouveau',
                beneficiaryType: 'Entrepreneur',
                requestDate: new Date().toISOString().split('T')[0],
                items: [{ localId: Date.now(), quantityKg: 0 }] 
            };
            if (currentUserRole && currentUserRole !== 'Central SSP') {
                const srsForRole = srs.find(s => s.name === currentUserRole);
                if (srsForRole) newItem.dranef = srsForRole.dranef;
            }
            setCurrentItem(newItem);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleSave = async () => {
        if (!currentItem || !currentItem.dranef || !currentItem.beneficiaryType || currentItem.items.length === 0) {
            showNotification({ message: "Veuillez remplir les informations de base et ajouter au moins une espèce.", type: 'error' });
            return;
        }
        // Validation based on beneficiary type
        if(currentItem.beneficiaryType === 'Entrepreneur' && (!currentItem.prestataireId || !currentItem.supplyContract)) {
            showNotification({ message: "Pour un entrepreneur, le bénéficiaire et le N° de marché sont obligatoires.", type: 'error' });
            return;
        }
        if(currentItem.beneficiaryType === 'Autre' && !currentItem.beneficiaryName) {
            showNotification({ message: "Veuillez saisir le nom du bénéficiaire 'Autre'.", type: 'error' });
            return;
        }
        if((currentItem.beneficiaryType === 'CRF' || currentItem.beneficiaryType === 'Autre') && !currentItem.requestPurpose) {
            showNotification({ message: "L'objet de la demande est obligatoire.", type: 'error' });
            return;
        }
        for(const item of currentItem.items) {
            if(!item.speciesId || !item.quantityKg || item.quantityKg <= 0) {
                showNotification({ message: "Chaque ligne doit avoir une espèce et une quantité positive.", type: 'error' });
                return;
            }
        }

        const { items, ...requestData } = currentItem;
        const requestToSave = toSnakeCase(requestData);

        try {
            if (requestToSave.id) { // UPDATE
                const { id, ...updates } = requestToSave;
                await updateItem('seedRequests', id, updates);
                const existingItemIds = seedRequestItems.filter(i => i.seedRequestId === id).map(i => i.id);
                await deleteItems('seedRequestItems', existingItemIds);
                const newItems = items.map(item => ({...item, seedRequestId: id, id: `sri-${Date.now()}-${Math.random()}`}));
                await addItems('seedRequestItems', newItems.map(toSnakeCase));
                showNotification({ type: 'success', message: 'Demande mise à jour.'});
            } else { // CREATE
                const newRequestId = `sreq-${Date.now()}`;
                requestToSave.id = newRequestId;
                await addItem('seedRequests', requestToSave);
                const newItems = items.map(item => ({...item, seedRequestId: newRequestId, status: 'En attente', id: `sri-${Date.now()}-${Math.random()}`}));
                await addItems('seedRequestItems', newItems.map(toSnakeCase));
                showNotification({ type: 'success', message: 'Demande créée.'});
            }
            await reloadData();
            handleCloseModal();
        } catch (error) {
             console.error("Failed to save seed request", error);
             showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde.'});
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Supprimer cette demande supprimera aussi toutes les espèces associées. Continuer?')) {
            try {
                const itemIdsToDelete = seedRequestItems.filter(i => i.seedRequestId === id).map(i => i.id);
                if (itemIdsToDelete.length > 0) {
                    await deleteItems('seedRequestItems', itemIdsToDelete);
                }
                await deleteItem('seedRequests', id);
                showNotification({ type: 'info', message: 'Demande supprimée.' });
                await reloadData();
            } catch (error) {
                showNotification({ type: 'error', message: 'Erreur lors de la suppression.' });
            }
        }
    };
    
    // --- Modal Input Handlers ---
    const handleRequestChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setCurrentItem(prev => prev ? { ...prev, [name]: value } as RequestFormState : null);
    };
    const handleItemChange = (localId: number, field: keyof SeedRequestItem | 'genus', value: string) => {
        if (!currentItem) return;
        const newItems = currentItem.items.map(item => {
            if (item.localId === localId) {
                const updatedItem = { ...item, [field]: value };
                if (field === 'genus') {
                    updatedItem.speciesId = ''; // Reset species if genus changes
                }
                const species = speciesMap.get(updatedItem.speciesId || '');
                const coeff = species?.seedingCoefficientKgPer1000Plants;
                if (coeff && updatedItem.quantityKg) {
                    updatedItem.correspondingPlants = Math.round((updatedItem.quantityKg / coeff) * 1000);
                } else {
                    updatedItem.correspondingPlants = 0;
                }
                return updatedItem;
            }
            return item;
        });
        setCurrentItem({ ...currentItem, items: newItems });
    };
    const handleItemQuantityChange = (localId: number, value: number) => {
        if (!currentItem) return;
        const newItems = currentItem.items.map(item => {
            if (item.localId === localId) {
                const updatedItem = { ...item, quantityKg: value };
                const species = speciesMap.get(updatedItem.speciesId || '');
                const coeff = species?.seedingCoefficientKgPer1000Plants;
                if (coeff && value) {
                    updatedItem.correspondingPlants = Math.round((value / coeff) * 1000);
                } else {
                    updatedItem.correspondingPlants = 0;
                }
                return updatedItem;
            }
            return item;
        });
        setCurrentItem({ ...currentItem, items: newItems });
    }
    const addItemRow = () => currentItem && setCurrentItem({...currentItem, items: [...currentItem.items, { localId: Date.now(), quantityKg: 0 }]});
    const removeItemRow = (localId: number) => currentItem && setCurrentItem({...currentItem, items: currentItem.items.filter(i => i.localId !== localId)});
    
    // --- Table Columns ---
    const columns: Column<SeedRequest>[] = [
        { Header: 'ID', accessor: 'id' },
        { Header: 'DRANEF', accessor: 'dranef' },
        { Header: 'Bénéficiaire', accessor: (row) => {
            switch(row.beneficiaryType) {
                case 'Entrepreneur': return prestataireMap.get(row.prestataireId || '') || 'N/A';
                case 'Autre': return row.beneficiaryName || 'Autre';
                case 'CRF': return 'CRF';
                default: return 'N/A';
            }
        }},
        { Header: 'Espèces Demandées', accessor: (row) => 
            seedRequestItems.filter(i => i.seedRequestId === row.id)
                .map(i => `${speciesMap.get(i.speciesId)?.commonName} (${i.quantityKg} kg)`).join(', ')
        },
        { Header: 'Date', accessor: 'requestDate' },
        { 
            Header: 'Statut', accessor: 'status',
            Cell: ({ value }) => {
                const statusColor = {'Nouveau': 'bg-yellow-100 text-yellow-800', 'Validé': 'bg-blue-100 text-blue-800', 'Traité': 'bg-rose-100 text-rose-800'}[value] || 'bg-slate-100';
                return <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColor}`}>{value}</span>;
            }
        },
        {
            Header: 'Actions', accessor: 'id',
            Cell: ({ row }) => (
                <div className="flex space-x-2">
                    <button onClick={() => handleOpenModal(row)} className="text-blue-600 hover:text-blue-900" title="Modifier"><PencilIcon /></button>
                    <button onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-900" title="Supprimer"><TrashIcon /></button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Demandes de Semences</h1>
            <Card>
                <div className="flex justify-between items-center mb-4">
                    <input type="text" placeholder="Rechercher..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full md:w-1/3 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500"/>
                    <button onClick={() => handleOpenModal()}
                        className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700 shadow focus:outline-none focus:ring-2 focus:ring-rose-500">
                        Nouvelle Demande
                    </button>
                </div>
                <Table columns={columns} data={filteredRequests} />
            </Card>

            {isModalOpen && currentItem && (
                <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={currentItem.id ? 'Modifier la Demande' : 'Nouvelle Demande'}>
                    <div className="space-y-4">
                        <fieldset className="p-4 border rounded-md">
                            <legend className="px-2 font-semibold text-slate-700">Informations Générales</legend>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div><label className="block text-sm font-medium text-slate-700">Date</label><input type="date" name="requestDate" value={currentItem.requestDate || ''} onChange={handleRequestChange} className="mt-1 w-full input-field"/></div>
                                <div><label className="block text-sm font-medium text-slate-700">DRANEF</label>
                                    <select name="dranef" value={currentItem.dranef || ''} onChange={handleRequestChange} disabled={currentUserRole !== 'Central SSP'} className="mt-1 w-full input-field disabled:bg-slate-100">
                                        <option value="">Sélectionner...</option>
                                        {DRANEFS.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                 <div><label className="block text-sm font-medium text-slate-700">Bénéficiaire</label>
                                    <select name="beneficiaryType" value={currentItem.beneficiaryType || ''} onChange={handleRequestChange} className="mt-1 w-full input-field">
                                        <option value="Entrepreneur">Entrepreneur</option>
                                        <option value="CRF">CRF</option>
                                        <option value="Autre">Autre</option>
                                    </select>
                                </div>
                            </div>
                        </fieldset>

                        <fieldset className="p-4 border rounded-md">
                            <legend className="px-2 font-semibold text-slate-700">Détails Bénéficiaire</legend>
                            {currentItem.beneficiaryType === 'Entrepreneur' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div><label className="block text-sm font-medium text-slate-700">Nom Entrepreneur</label>
                                        <select name="prestataireId" value={currentItem.prestataireId || ''} onChange={handleRequestChange} className="mt-1 w-full input-field">
                                            <option value="">Sélectionner...</option>
                                            {prestataires.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                        </select>
                                    </div>
                                    <div><label className="block text-sm font-medium text-slate-700">N° Marché Fourniture Plants</label><input type="text" name="supplyContract" value={currentItem.supplyContract || ''} onChange={handleRequestChange} className="mt-1 w-full input-field"/></div>
                                </div>
                            )}
                             {currentItem.beneficiaryType === 'Autre' && (
                                <div><label className="block text-sm font-medium text-slate-700">Nom du Bénéficiaire</label><input type="text" name="beneficiaryName" value={currentItem.beneficiaryName || ''} onChange={handleRequestChange} className="mt-1 w-full input-field"/></div>
                            )}
                             {(currentItem.beneficiaryType === 'CRF' || currentItem.beneficiaryType === 'Autre') && (
                                <div><label className="block text-sm font-medium text-slate-700">Objet de la demande</label><textarea name="requestPurpose" value={currentItem.requestPurpose || ''} onChange={handleRequestChange} rows={2} className="mt-1 w-full input-field"/></div>
                             )}
                        </fieldset>
                        
                        <fieldset className="p-4 border rounded-md">
                            <legend className="px-2 font-semibold text-slate-700">Espèces Demandées</legend>
                            <div className="space-y-3">
                            {currentItem.items.map((item) => (
                                <div key={item.localId} className="grid grid-cols-12 gap-x-3 gap-y-2 items-end p-3 bg-slate-50 rounded-md">
                                    <div className="col-span-3"><label className="text-xs font-medium text-slate-600">Genre</label><select value={item.genus || ''} onChange={e => handleItemChange(item.localId, 'genus', e.target.value)} className="w-full input-field-sm"><option value="">Sélectionner...</option>{genera.map(g => <option key={g} value={g}>{g}</option>)}</select></div>
                                    <div className="col-span-4"><label className="text-xs font-medium text-slate-600">Espèce</label><select value={item.speciesId || ''} onChange={e => handleItemChange(item.localId, 'speciesId', e.target.value)} disabled={!item.genus} className="w-full input-field-sm disabled:bg-slate-200"><option value="">Sélectionner...</option>{item.genus && speciesByGenus.get(item.genus)?.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}</select></div>
                                    <div className="col-span-2"><label className="text-xs font-medium text-slate-600">Qté (kg)</label><input type="number" value={item.quantityKg || ''} onChange={e => handleItemQuantityChange(item.localId, e.target.valueAsNumber || 0)} className="w-full input-field-sm"/></div>
                                    <div className="col-span-2"><label className="text-xs font-medium text-slate-600">Nb Plants</label><input type="text" readOnly value={item.correspondingPlants ? item.correspondingPlants.toLocaleString('fr-FR') : '0'} className="w-full input-field-sm bg-slate-200 cursor-default"/></div>
                                    <div className="col-span-1"><button onClick={() => removeItemRow(item.localId)} className="p-2 text-red-500 hover:text-red-700"><TrashIcon /></button></div>
                                </div>
                            ))}
                            </div>
                            <button onClick={addItemRow} className="mt-3 px-3 py-1.5 text-sm bg-rose-100 text-rose-800 rounded-md hover:bg-rose-200">+ Ajouter une espèce</button>
                        </fieldset>

                        {currentUserRole === 'Central SSP' && currentItem.id && (
                           <div><label className="block text-sm font-medium text-slate-700">Statut</label>
                               <select name="status" value={currentItem.status} onChange={handleRequestChange} className="mt-1 w-full input-field">
                                   <option>Nouveau</option><option>Validé</option>
                               </select>
                           </div>
                        )}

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

const PencilIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>);
const TrashIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>);

export default SeedNeeds;
