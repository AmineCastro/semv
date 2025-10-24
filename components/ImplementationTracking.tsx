import React, { useState, useMemo } from 'react';
import type { MockData, PurchaseRecord, Reception, Species, Prestataire, Srs, NotificationType, StockItem } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
// FIX: Imported addItem to persist new receptions and stock items.
import { addItem } from '../services/apiService';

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

interface ImplementationTrackingProps {
    data: MockData;
    // FIX: Changed setData to reloadData to refetch data from the server after mutations.
    reloadData: () => Promise<void>;
    showNotification: (notification: NotificationType) => void;
}

interface PurchaseProgressRow extends PurchaseRecord {
    id: string; // purchase record id
    speciesName: string;
    prestataireName: string;
    quantityReceived: number;
    quantityRemaining: number;
    progress: number;
    status: 'En attente' | 'En cours' | 'Terminé';
}

const FileIcon: React.FC<{className?: string}> = ({className}) => (<svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${className}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" /></svg>);

const ImplementationTracking: React.FC<ImplementationTrackingProps> = ({ data, reloadData, showNotification }) => {
    const { purchaseRecords, species, prestataires, receptions, srs, stockItems } = data;

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedPurchase, setSelectedPurchase] = useState<PurchaseProgressRow | null>(null);
    const [newReception, setNewReception] = useState<Partial<Reception> & { file?: File }>({});

    const { speciesMap, prestataireMap } = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s.commonName]));
        const prestataireMap = new Map(prestataires.map(p => [p.id, p.name]));
        return { speciesMap, prestataireMap };
    }, [species, prestataires]);

    const progressData = useMemo(() => {
        return purchaseRecords.map(pr => {
            const receptionsForPurchase = receptions.filter(r => r.purchaseRecordId === pr.id);
            const quantityReceived = receptionsForPurchase.reduce((sum, r) => sum + r.quantityReceivedKg, 0);
            const quantityRemaining = pr.quantityKg - quantityReceived;
            const progress = pr.quantityKg > 0 ? (quantityReceived / pr.quantityKg) * 100 : 0;
            let status: PurchaseProgressRow['status'] = 'En attente';
            if (quantityReceived > 0) {
                status = quantityRemaining > 0.01 ? 'En cours' : 'Terminé';
            }
            return {
                ...pr,
                speciesName: speciesMap.get(pr.speciesId) || 'N/A',
                prestataireName: prestataireMap.get(pr.prestataireId) || 'N/A',
                quantityReceived,
                quantityRemaining,
                progress,
                status
            };
        }).sort((a,b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());
    }, [purchaseRecords, receptions, speciesMap, prestataireMap]);

    const handleOpenModal = (purchase: PurchaseProgressRow) => {
        setSelectedPurchase(purchase);
        setNewReception({ purchaseRecordId: purchase.id, receptionDate: new Date().toISOString().split('T')[0] });
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedPurchase(null);
        setNewReception({});
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setNewReception(p => ({ ...p, file: e.target.files![0] }));
        }
    };
    
    const handleAddReception = async () => {
        if (!selectedPurchase || !newReception.receptionReportNumber || !newReception.receptionDate || !newReception.quantityReceivedKg) {
            showNotification({ type: 'error', message: "Veuillez remplir tous les champs de la réception."});
            return;
        }

        if (newReception.quantityReceivedKg > (selectedPurchase.quantityRemaining + 0.001) ) { // Add tolerance for float issues
            showNotification({ type: 'error', message: `La quantité reçue (${newReception.quantityReceivedKg}kg) ne peut pas dépasser la quantité restante (${(selectedPurchase.quantityRemaining ?? 0).toFixed(2)}kg).`});
            return;
        }

        const receptionToAdd: Reception = {
            id: `recep-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            purchaseRecordId: newReception.purchaseRecordId!,
            receptionReportNumber: newReception.receptionReportNumber!,
            receptionDate: newReception.receptionDate!,
            quantityReceivedKg: newReception.quantityReceivedKg!,
            fileName: newReception.file?.name,
        };

        try {
            await addItem('receptions', toSnakeCase(receptionToAdd));
            showNotification({ type: 'success', message: `Réception enregistrée. Vous pouvez maintenant créer une entrée en stock.` });
            
            await reloadData();
            // Reset form for next entry
            setNewReception({ purchaseRecordId: selectedPurchase.id, receptionDate: new Date().toISOString().split('T')[0] });
            // The modal will stay open and the reception list will be updated after reloadData triggers a re-render.
            
        } catch (error) {
            console.error("Failed to add reception", error);
            showNotification({ type: 'error', message: "Erreur lors de l'enregistrement de la réception."});
        }
    };

    const columns: Column<PurchaseProgressRow>[] = [
        { Header: 'N° Commande', accessor: 'purchaseOrderNumber'},
        { Header: 'Prestataire', accessor: 'prestataireName'},
        { Header: 'Espèce', accessor: 'speciesName'},
        { Header: 'Qté Prévue (kg)', accessor: 'quantityKg', Cell: ({value}) => (typeof value === 'number' ? value.toFixed(2) : 'N/A') },
        { Header: 'Qté Reçue (kg)', accessor: 'quantityReceived', Cell: ({value}) => (typeof value === 'number' ? value.toFixed(2) : 'N/A') },
        { Header: 'Reste (kg)', accessor: 'quantityRemaining', Cell: ({value}) => (typeof value === 'number' ? value.toFixed(2) : 'N/A') },
        { 
            Header: 'Avancement',
            accessor: 'progress',
            Cell: ({value}) => (
                <div className="w-full bg-slate-200 rounded-full h-4">
                    <div className="bg-emerald-500 h-4 rounded-full" style={{ width: `${value}%` }}></div>
                </div>
            )
        },
        { 
            Header: 'Statut', 
            accessor: 'status',
            Cell: ({ value }) => {
                const statusColor = { 'En attente': 'bg-slate-100 text-slate-800', 'En cours': 'bg-yellow-100 text-yellow-800', 'Terminé': 'bg-emerald-100 text-emerald-800' }[value];
                return <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColor}`}>{value}</span>;
            }
        },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <button onClick={() => handleOpenModal(row)} className="px-3 py-1 bg-rose-100 text-rose-800 text-sm font-semibold rounded-md hover:bg-rose-200">
                    Gérer Réceptions
                </button>
            )
        }
    ];

    const receptionsForSelected = useMemo(() => {
        if (!selectedPurchase) return [];
        return receptions.filter(r => r.purchaseRecordId === selectedPurchase.id);
    }, [selectedPurchase, receptions]);

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Suivi de la Mise en Oeuvre des Commandes</h1>
            <Card>
                <Table columns={columns} data={progressData} />
            </Card>

            {isModalOpen && selectedPurchase && (
                <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={`Suivi de la commande: ${selectedPurchase.purchaseOrderNumber}`}>
                    <div className="space-y-6">
                        <Card>
                            <h3 className="font-bold text-lg mb-2">{selectedPurchase.speciesName} - {selectedPurchase.prestataireName}</h3>
                            <div className="grid grid-cols-3 gap-4 text-center">
                                <div><p className="text-black font-bold">Quantité Prévue</p><p className="font-bold text-2xl">{(selectedPurchase.quantityKg ?? 0).toFixed(2)} kg</p></div>
                                <div><p className="text-black font-bold">Quantité Reçue</p><p className="font-bold text-2xl text-emerald-600">{(selectedPurchase.quantityReceived ?? 0).toFixed(2)} kg</p></div>
                                <div><p className="text-black font-bold">Reste à recevoir</p><p className="font-bold text-2xl text-red-600">{(selectedPurchase.quantityRemaining ?? 0).toFixed(2)} kg</p></div>
                            </div>
                        </Card>

                        <Card>
                             <h3 className="font-semibold text-lg mb-4 text-black">Historique des Réceptions</h3>
                             {receptionsForSelected.length > 0 ? (
                                <ul className="space-y-3 max-h-48 overflow-y-auto pr-2">
                                    {receptionsForSelected.map(r => (
                                        <li key={r.id} className="p-3 bg-slate-50 rounded-lg">
                                            <div className="flex justify-between items-center text-sm text-gray-800">
                                                <span>N° PV: <span className="font-semibold">{r.receptionReportNumber}</span></span>
                                                <span>Date: <span className="font-semibold">{new Date(r.receptionDate).toLocaleDateString('fr-FR')}</span></span>
                                                <span className="font-semibold text-emerald-700">{r.quantityReceivedKg} kg</span>
                                            </div>
                                            {r.fileName && (
                                                <div className="text-xs text-slate-500 mt-1.5 flex items-center">
                                                    <FileIcon className="mr-1.5 text-slate-400" />
                                                    <span>{r.fileName}</span>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                             ) : <p className="text-slate-500 text-center py-4">Aucune réception enregistrée.</p>}
                        </Card>
                        
                        {selectedPurchase.status !== 'Terminé' && (
                             <Card>
                                 <h3 className="font-semibold text-lg mb-4 text-black">Ajouter une Nouvelle Réception</h3>
                                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                                    <div>
                                        <label className="block text-sm font-medium text-black">N° PV Réception</label>
                                        <input type="text" value={newReception.receptionReportNumber || ''} onChange={(e) => setNewReception(p => ({...p, receptionReportNumber: e.target.value}))} className="mt-1 block w-full input-field"/>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-black">Date Réception</label>
                                        <input type="date" value={newReception.receptionDate || ''} onChange={(e) => setNewReception(p => ({...p, receptionDate: e.target.value}))} className="mt-1 block w-full input-field"/>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-black">Quantité Reçue (kg)</label>
                                        <input type="number" value={newReception.quantityReceivedKg || ''} onChange={(e) => setNewReception(p => ({...p, quantityReceivedKg: e.target.valueAsNumber}))} className="mt-1 block w-full input-field"/>
                                    </div>
                                     <div>
                                        <label className="block text-sm font-medium text-black">Importer PV (Optionnel)</label>
                                        <input type="file" onChange={handleFileChange} className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-rose-50 file:text-rose-700 hover:file:bg-rose-100"/>
                                    </div>
                                 </div>
                                  <div className="flex justify-end mt-4">
                                    <button onClick={handleAddReception} className="px-4 py-2 bg-rose-600 text-white font-bold rounded-md hover:bg-rose-700">Enregistrer la Réception</button>
                                </div>
                            </Card>
                        )}
                    </div>
                </Modal>
            )}
        </div>
    );
};

export default ImplementationTracking;