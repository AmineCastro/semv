import React, { useState, useMemo, useEffect } from 'react';
import type { MockData, StockItem, Lot, Reception, Species, Role, NotificationType, Prestataire, SeedStand, PurchaseRecord, Srs, Region } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
import { addItem, updateItem } from '../services/apiService';

interface StockEntriesProps {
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

const DetailItem: React.FC<{ label: string, value: React.ReactNode }> = ({ label, value }) => (
    <div>
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="text-sm font-semibold text-slate-800">{value || '-'}</dd>
    </div>
);

const HarvestIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-sky-500 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2h10a2 2 0 002-2v-1a2 2 0 012-2h1.945M7.732 4.053A8.001 8.001 0 0112 3c2.98 0 5.68.98 7.732 2.673m-15.464 0A8.003 8.003 0 0112 3c1.39 0 2.704.34 3.868.947M8 14v4m4-4v4m4-4v4" />
    </svg>
);

const PurchaseIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-emerald-500 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
    </svg>
);

type FormData = {
    // Harvest
    harvest_speciesId?: string;
    harvest_seedStandId?: string;
    harvest_harvestDate?: string;
    harvest_lotId?: string;
    harvest_numberOfBags?: number;
    harvest_grossWeight?: number;
    harvest_srsId?: string;
    // Purchase
    purchase_purchaseRecordId?: string;
    purchase_pvNumber?: string;
    purchase_receptionDate?: string;
    purchase_numberOfBags?: number;
    purchase_grossWeight?: number;
    // Common
    netWeight?: number;
    stockEntryDate?: string;
    stockStatus?: 'Disponible' | 'En attente';
    selectedGenus?: string;
}

const StockEntries: React.FC<StockEntriesProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { stockItems, lots, receptions, species, purchaseRecords, srs, seedStands, prestataires, regions } = data;
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [entryType, setEntryType] = useState<'regie' | 'achat' | null>(null);
    const [formData, setFormData] = useState<Partial<FormData>>({});

    // Filters
    const [filterSrs, setFilterSrs] = useState('all');
    const [filterSpecies, setFilterSpecies] = useState('all');
    const [filterStatus, setFilterStatus] = useState<'all' | 'Disponible' | 'En attente'>('all');

    const { speciesMap, srsMap, prestataireMap, seedStandMap, regionMap, genera, speciesByGenus, purchaseRecordMap } = useMemo(() => ({
        speciesMap: new Map(species.map(s => [s.id, s])),
        srsMap: new Map(srs.map(s => [s.id, s.name])),
        prestataireMap: new Map(prestataires.map(p => [p.id, p.name])),
        seedStandMap: new Map(seedStands.map(ss => [ss.id, ss])),
        regionMap: new Map(regions.map(r => [r.id, r])),
        genera: [...new Set(species.map(s => s.genus))].sort(),
        speciesByGenus: species.reduce((acc, s) => {
            if (!acc.has(s.genus)) acc.set(s.genus, []);
            acc.get(s.genus)!.push(s);
            return acc;
        }, new Map<string, Species[]>()),
        purchaseRecordMap: new Map(purchaseRecords.map(p => [p.id, p])),
    }), [species, srs, prestataires, seedStands, regions, purchaseRecords]);

    const filteredStockItems = useMemo(() => {
        let items = stockItems;
        if (currentUserRole !== 'Central SSP') {
            const srsId = srsIdMap[currentUserRole!];
            items = items.filter(item => item.srsId === srsId);
        }

        return items.filter(item => {
            const srsMatch = filterSrs === 'all' || item.srsId === filterSrs;
            const speciesMatch = filterSpecies === 'all' || item.speciesId === filterSpecies;
            const statusMatch = filterStatus === 'all' || item.status === filterStatus;
            return srsMatch && speciesMatch && statusMatch;
        });
    }, [stockItems, currentUserRole, filterSrs, filterSpecies, filterStatus]);
    
    const uniqueSpeciesInStock = useMemo(() => {
        const speciesIds = new Set(stockItems.map(item => item.speciesId));
        return Array.from(speciesIds).map(id => speciesMap.get(id)).filter(Boolean) as Species[];
    },[stockItems, speciesMap]);

    const availablePurchaseRecords = useMemo(() => {
        const receivedQuantities = receptions.reduce((acc, r) => {
            acc[r.purchaseRecordId] = (acc[r.purchaseRecordId] || 0) + r.quantityReceivedKg;
            return acc;
        }, {} as Record<string, number>);

        return purchaseRecords.filter(p => {
            const ordered = p.quantityKg;
            const received = receivedQuantities[p.id] || 0;
            return ordered > received;
        });
    }, [purchaseRecords, receptions]);
    
    const selectedPurchaseRecord = useMemo(() => {
        return formData.purchase_purchaseRecordId ? purchaseRecordMap.get(formData.purchase_purchaseRecordId) : null;
    }, [formData.purchase_purchaseRecordId, purchaseRecordMap]);

    const handleOpenModal = () => {
        setEntryType(null);
        setFormData({ stockEntryDate: new Date().toISOString().split('T')[0], stockStatus: 'Disponible' });
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEntryType(null);
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        const isNumber = type === 'number';

        setFormData(prev => ({ ...prev, [name]: isNumber ? (value === '' ? undefined : parseFloat(value)) : value }));

        if(name === 'selectedGenus') {
            setFormData(prev => ({...prev, harvest_speciesId: ''}));
        }
    };

    useEffect(() => { // Auto-generate lot ID for harvests
        if (entryType !== 'regie' || !formData.harvest_harvestDate || !formData.harvest_speciesId || !formData.harvest_seedStandId) {
             setFormData(prev => ({...prev, harvest_lotId: ''}));
             return;
        }

        const getSpeciesAbbreviation = (scientificName: string) => {
            const words = scientificName.split(' ');
            return words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : scientificName.substring(0, 2).toUpperCase();
        };

        const year = new Date(formData.harvest_harvestDate).getFullYear().toString().slice(-2);
        const species = speciesMap.get(formData.harvest_speciesId);
        const seedStand = seedStandMap.get(formData.harvest_seedStandId);
        if (!species || !seedStand) return;
        
        const region = regionMap.get(seedStand.regionId);
        if (!region) return;

        const speciesAbbr = getSpeciesAbbreviation(species.scientificName);
        const regionCode = region.code;
        const prefix = `${year}-${speciesAbbr}-${regionCode}-`;

        let maxSeq = 0;
        lots.forEach(lot => {
            if (lot.id.startsWith(prefix)) {
                const seq = parseInt(lot.id.split('-').pop() || '0', 10);
                if (seq > maxSeq) maxSeq = seq;
            }
        });
        const newSeq = (maxSeq + 1).toString().padStart(3, '0');
        const newLotId = `${prefix}${newSeq}`;

        setFormData(prev => ({...prev, harvest_lotId: newLotId}));
    }, [entryType, formData.harvest_harvestDate, formData.harvest_speciesId, formData.harvest_seedStandId, lots, speciesMap, seedStandMap, regionMap]);

    const handleSave = async () => {
        if (entryType === 'regie') {
            const { harvest_lotId, harvest_speciesId, harvest_seedStandId, harvest_harvestDate, harvest_numberOfBags, harvest_grossWeight, harvest_srsId, netWeight, stockEntryDate, stockStatus } = formData;
            if (!harvest_lotId || !harvest_speciesId || !harvest_srsId || !harvest_seedStandId || !harvest_harvestDate || !harvest_grossWeight || !netWeight || !stockEntryDate || !stockStatus) {
                showNotification({type: 'error', message: 'Veuillez remplir tous les champs pour la récolte.'});
                return;
            }
            if(netWeight > harvest_grossWeight) {
                showNotification({type: 'error', message: 'Le poids net ne peut pas dépasser le poids brut.'});
                return;
            }
            try {
                const newLot: Omit<Lot, 'provenanceId' | 'prestataireId'> = {
                    id: harvest_lotId,
                    speciesId: harvest_speciesId,
                    seedStandId: harvest_seedStandId,
                    harvestDate: harvest_harvestDate,
                    harvestYear: new Date(harvest_harvestDate).getFullYear(),
                    quantityKg: harvest_grossWeight,
                    numberOfBags: harvest_numberOfBags,
                    srsId: harvest_srsId,
                };
                await addItem('lots', toSnakeCase(newLot));

                const newStockItem: Omit<StockItem, 'id'> = { lotId: harvest_lotId, speciesId: harvest_speciesId, quantityKg: netWeight, entryDate: stockEntryDate, srsId: harvest_srsId, status: stockStatus };
                await addItem('stockItems', toSnakeCase({...newStockItem, id: `stock-${Date.now()}`}));

                showNotification({type: 'success', message: `Lot ${harvest_lotId} et entrée en stock créés.`});
                await reloadData();
                handleCloseModal();
            } catch (error) { showNotification({type: 'error', message: 'Erreur lors de la création.'}); }

        } else if (entryType === 'achat') {
            const { purchase_purchaseRecordId, purchase_pvNumber, purchase_receptionDate, purchase_numberOfBags, purchase_grossWeight, netWeight, stockStatus } = formData;
            const purchaseRecord = selectedPurchaseRecord;
            if (!purchase_purchaseRecordId || !purchaseRecord || !purchase_pvNumber || !purchase_receptionDate || !netWeight || !stockStatus) {
                showNotification({type: 'error', message: 'Veuillez remplir tous les champs pour l\'achat.'});
                return;
            }
             try {
                const newReception: Omit<Reception, 'id'> = {
                    purchaseRecordId: purchase_purchaseRecordId,
                    receptionReportNumber: purchase_pvNumber,
                    receptionDate: purchase_receptionDate,
                    quantityReceivedKg: netWeight,
                    quantityReceivedGrossKg: purchase_grossWeight,
                    numberOfBags: purchase_numberOfBags,
                };
                await addItem('receptions', toSnakeCase({...newReception, id: `recep-${Date.now()}`}));
                
                const newStockItem: Omit<StockItem, 'id'> = {
                    lotId: purchaseRecord.lotId,
                    speciesId: purchaseRecord.speciesId,
                    quantityKg: netWeight,
                    entryDate: purchase_receptionDate,
                    srsId: purchaseRecord.srsId,
                    status: stockStatus,
                };
                await addItem('stockItems', toSnakeCase({...newStockItem, id: `stock-${Date.now()}`}));
                
                showNotification({type: 'success', message: `Réception et entrée en stock créées pour le lot ${purchaseRecord.lotId}.`});
                await reloadData();
                handleCloseModal();
            } catch (error) { showNotification({type: 'error', message: 'Erreur lors de la création.'}); }
        }
    };

    const handleValidate = async (stockItemId: string) => {
        if (window.confirm("Êtes-vous sûr de vouloir valider cette entrée en stock ? Le statut passera à 'Disponible'.")) {
            try {
                await updateItem('stockItems', stockItemId, { status: 'Disponible' });
                showNotification({ type: 'success', message: 'Entrée en stock validée.' });
                await reloadData();
            } catch (error) {
                console.error("Failed to validate stock item", error);
                showNotification({ type: 'error', message: "Erreur lors de la validation." });
            }
        }
    };

    const columns: Column<StockItem>[] = [
        { Header: 'ID Lot', accessor: 'lotId' },
        { Header: 'Espèce', accessor: (row) => speciesMap.get(row.speciesId)?.commonName || 'N/A' },
        { Header: 'Poids Net (kg)', accessor: 'quantityKg', Cell: ({value}) => value.toFixed(2) },
        { Header: 'Date Entrée', accessor: 'entryDate' },
        { Header: 'SRS', accessor: (row) => srsMap.get(row.srsId) || 'N/A' },
        { Header: 'Statut', accessor: 'status', Cell: ({value}) => {
            const color = value === 'Disponible' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800';
            return <span className={`px-2 py-1 text-xs font-semibold rounded-full ${color}`}>{value}</span>;
        }},
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => {
                if (row.status === 'En attente') {
                    return (
                        <button
                            onClick={() => handleValidate(row.id)}
                            className="px-3 py-1 bg-emerald-100 text-emerald-800 text-sm font-semibold rounded-md hover:bg-emerald-200 transition-colors"
                            title="Valider et rendre disponible"
                        >
                            Valider
                        </button>
                    );
                }
                return null;
            },
        }
    ];

    const isSrsUser = currentUserRole !== 'Central SSP';
    const srsForUser = isSrsUser ? srs.find(s => s.name === currentUserRole) : null;
    if (isSrsUser && srsForUser && entryType === 'regie' && !formData.harvest_srsId) {
        setFormData(prev => ({...prev, harvest_srsId: srsForUser.id}));
    }

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Entrées en Stock</h1>
            <Card>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 items-end">
                    {currentUserRole === 'Central SSP' && (
                        <div>
                            <label htmlFor="srs-filter" className="block text-sm font-medium text-slate-700">Filtrer par SRS</label>
                            <select id="srs-filter" value={filterSrs} onChange={e => setFilterSrs(e.target.value)} className="mt-1 w-full input-field">
                                <option value="all">Tous les SRS</option>
                                {srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                    )}
                    <div>
                        <label htmlFor="species-filter" className="block text-sm font-medium text-slate-700">Filtrer par Espèce</label>
                        <select id="species-filter" value={filterSpecies} onChange={e => setFilterSpecies(e.target.value)} className="mt-1 w-full input-field">
                            <option value="all">Toutes les espèces</option>
                            {uniqueSpeciesInStock.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="status-filter" className="block text-sm font-medium text-slate-700">Filtrer par Statut</label>
                        <select id="status-filter" value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)} className="mt-1 w-full input-field">
                            <option value="all">Tous les statuts</option>
                            <option value="Disponible">Disponible</option>
                            <option value="En attente">En attente</option>
                        </select>
                    </div>
                     <div className="flex justify-end">
                        <button onClick={handleOpenModal} className="w-full px-4 py-2 bg-sky-600 text-white rounded-md hover:bg-sky-700">Nouvelle Entrée</button>
                    </div>
                </div>
                <Table columns={columns} data={filteredStockItems} />
            </Card>

            <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={!entryType ? "Choisir le mode de fourniture" : `Nouvelle Entrée: ${entryType === 'regie' ? 'Récolte Interne' : 'Achat Externe'}`}>
                {!entryType ? (
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <button onClick={() => setEntryType('regie')} className="flex flex-col items-center p-6 bg-slate-50 rounded-lg border-2 border-transparent hover:border-sky-500 hover:bg-sky-50 transition-all text-center">
                            <HarvestIcon />
                            <span className="text-xl font-semibold text-sky-700">Régie (Récolte interne)</span>
                            <p className="text-sm text-slate-500 mt-2">Enregistrer une nouvelle récolte et la mettre en stock.</p>
                        </button>
                        <button onClick={() => setEntryType('achat')} className="flex flex-col items-center p-6 bg-slate-50 rounded-lg border-2 border-transparent hover:border-emerald-500 hover:bg-emerald-50 transition-all text-center">
                            <PurchaseIcon />
                            <span className="text-xl font-semibold text-emerald-700">Achat (Prestataire externe)</span>
                            <p className="text-sm text-slate-500 mt-2">Enregistrer la réception d'une commande et la mettre en stock.</p>
                        </button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <button onClick={() => setEntryType(null)} className="text-sm text-sky-600 hover:underline mb-2 flex items-center">
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                            Retour
                        </button>
                        {entryType === 'regie' ? (
                            <div className="space-y-4">
                                <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold">Détails de la Récolte</legend>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div><label className="block text-sm font-medium">Genre</label><select name="selectedGenus" value={formData.selectedGenus || ''} onChange={handleInputChange} className="mt-1 w-full input-field"><option value="">Sélectionner...</option>{genera.map(g=><option key={g} value={g}>{g}</option>)}</select></div>
                                        <div><label className="block text-sm font-medium">Espèce</label><select name="harvest_speciesId" value={formData.harvest_speciesId || ''} onChange={handleInputChange} disabled={!formData.selectedGenus} className="mt-1 w-full input-field disabled:bg-slate-100"><option value="">Sélectionner...</option>{formData.selectedGenus && speciesByGenus.get(formData.selectedGenus)?.map(s=><option key={s.id} value={s.id}>{s.commonName}</option>)}</select></div>
                                        <div className="md:col-span-2"><label className="block text-sm font-medium">Peuplement Semencier</label><select name="harvest_seedStandId" value={formData.harvest_seedStandId || ''} onChange={handleInputChange} disabled={!formData.harvest_speciesId} className="mt-1 w-full input-field disabled:bg-slate-100"><option value="">Sélectionner...</option>{seedStands.filter(ss=>ss.speciesId === formData.harvest_speciesId).map(ss=><option key={ss.id} value={ss.id}>{ss.name}</option>)}</select></div>
                                        <div><label className="block text-sm font-medium">Date de récolte</label><input type="date" name="harvest_harvestDate" value={formData.harvest_harvestDate || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">N° Lot (auto)</label><input type="text" name="harvest_lotId" value={formData.harvest_lotId || ''} readOnly className="mt-1 w-full input-field bg-slate-100"/></div>
                                        <div><label className="block text-sm font-medium">SRS</label><select name="harvest_srsId" value={formData.harvest_srsId || ''} onChange={handleInputChange} disabled={isSrsUser} className={`mt-1 w-full input-field ${isSrsUser ? 'bg-slate-100' : ''}`}><option value="">Sélectionner...</option>{srs.filter(s=>['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                                    </div>
                                </fieldset>
                                <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold">Détails du Stock</legend>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        <div><label className="block text-sm font-medium">Nb. Sacs</label><input type="number" name="harvest_numberOfBags" value={formData.harvest_numberOfBags || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">Poids Brut (kg)</label><input type="number" name="harvest_grossWeight" value={formData.harvest_grossWeight || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">Poids Net (kg)</label><input type="number" name="netWeight" value={formData.netWeight || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">Date d'entrée</label><input type="date" name="stockEntryDate" value={formData.stockEntryDate || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div className="md:col-span-2"><label className="block text-sm font-medium">Statut</label><select name="stockStatus" value={formData.stockStatus || ''} onChange={handleInputChange} className="mt-1 w-full input-field"><option value="Disponible">Disponible</option><option value="En attente">En attente de contrôle</option></select></div>
                                    </div>
                                </fieldset>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold">Détails de l'Achat</legend>
                                    <div><label className="block text-sm font-medium">N° Commande / Marché</label><select name="purchase_purchaseRecordId" value={formData.purchase_purchaseRecordId || ''} onChange={handleInputChange} className="mt-1 w-full input-field"><option value="">Sélectionner une commande...</option>{availablePurchaseRecords.map(p => <option key={p.id} value={p.id}>{p.purchaseOrderNumber} ({prestataireMap.get(p.prestataireId)})</option>)}</select></div>
                                    {selectedPurchaseRecord && <div className="mt-2 p-2 bg-slate-50 text-sm rounded-md"><b>Espèce:</b> {speciesMap.get(selectedPurchaseRecord.speciesId)?.commonName}, <b>Lot associé:</b> {selectedPurchaseRecord.lotId}</div>}
                                </fieldset>
                                {selectedPurchaseRecord && <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold">Détails Réception & Stock</legend>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium">N° PV de Réception</label>
                                            <textarea name="purchase_pvNumber" value={formData.purchase_pvNumber || ''} onChange={handleInputChange} className="mt-1 w-full input-field" rows={2} placeholder="Saisir un ou plusieurs N° de PV, séparés par des virgules"></textarea>
                                        </div>
                                        <div><label className="block text-sm font-medium">Date de Réception</label><input type="date" name="purchase_receptionDate" value={formData.purchase_receptionDate || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">Nb. Sacs</label><input type="number" name="purchase_numberOfBags" value={formData.purchase_numberOfBags || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">Poids Brut Reçu (kg)</label><input type="number" name="purchase_grossWeight" value={formData.purchase_grossWeight || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div><label className="block text-sm font-medium">Poids Net Reçu (kg)</label><input type="number" name="netWeight" value={formData.netWeight || ''} onChange={handleInputChange} className="mt-1 w-full input-field"/></div>
                                        <div className="md:col-span-3"><label className="block text-sm font-medium">Statut du Stock</label><select name="stockStatus" value={formData.stockStatus || ''} onChange={handleInputChange} className="mt-1 w-full input-field"><option value="En attente">En attente de contrôle</option><option value="Disponible">Disponible</option></select></div>
                                    </div>
                                </fieldset>}
                            </div>
                        )}
                        <div className="flex justify-end space-x-3 pt-4">
                            <button onClick={handleCloseModal} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300">Annuler</button>
                            <button onClick={handleSave} className="px-4 py-2 bg-sky-600 text-white rounded-md hover:bg-sky-700">Enregistrer l'Entrée</button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default StockEntries;