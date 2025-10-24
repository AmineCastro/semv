import React, { useState, useMemo } from 'react';
import type { MockData, StockItem, Role, NotificationType, Species, Srs } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
import { updateItem, addItem } from '../services/apiService';

interface StockUpdateProps {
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

const StockUpdate: React.FC<StockUpdateProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { stockItems: allStockItems, species, srs } = data;
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    
    const [currentItem, setCurrentItem] = useState<StockItem | null>(null);
    const [adjustmentType, setAdjustmentType] = useState<'Ajout' | 'Déduction'>('Ajout');
    const [adjustmentQty, setAdjustmentQty] = useState<number>(0);
    const [adjustmentReason, setAdjustmentReason] = useState('');

    const { speciesMap, srsMap } = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s.commonName]));
        const srsMap = new Map(srs.map(s => [s.id, s.name]));
        return { speciesMap, srsMap };
    }, [species, srs]);

    const visibleStockItems = useMemo(() => {
        if (currentUserRole === 'Central SSP') {
            return allStockItems;
        }
        const srsId = srsIdMap[currentUserRole!];
        return allStockItems.filter(item => item.srsId === srsId);
    }, [allStockItems, currentUserRole]);

    const filteredStockItems = useMemo(() => {
        return visibleStockItems.filter(item => {
            const speciesName = speciesMap.get(item.speciesId) || '';
            const searchTermLower = searchTerm.toLowerCase();
            return (
                item.lotId.toLowerCase().includes(searchTermLower) ||
                speciesName.toLowerCase().includes(searchTermLower)
            );
        });
    }, [visibleStockItems, searchTerm, speciesMap]);

    const handleOpenModal = (item: StockItem) => {
        setCurrentItem(item);
        setAdjustmentType('Ajout');
        setAdjustmentQty(0);
        setAdjustmentReason('');
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCurrentItem(null);
    };

    const handleSave = async () => {
        if (!currentItem || adjustmentQty <= 0 || !adjustmentReason) {
            showNotification({ type: 'error', message: "Veuillez saisir une quantité positive et un motif." });
            return;
        }

        let newQuantity = currentItem.quantityKg;

        if (adjustmentType === 'Déduction') {
            if (adjustmentQty > currentItem.quantityKg) {
                showNotification({ type: 'error', message: "La quantité à déduire ne peut pas dépasser le stock actuel." });
                return;
            }
            newQuantity -= adjustmentQty;
        } else {
            newQuantity += adjustmentQty;
        }

        try {
            await updateItem('stockItems', currentItem.id, { quantityKg: newQuantity });
            
            if (adjustmentType === 'Déduction') {
                await addItem('distributions', {
                    stockItemId: currentItem.id,
                    quantityKg: adjustmentQty,
                    destination: `Ajustement manuel: ${adjustmentReason}`,
                    distributionDate: new Date().toISOString().split('T')[0],
                });
            }
            
            showNotification({ type: 'success', message: 'Stock mis à jour avec succès.' });
            await reloadData();
            handleCloseModal();
        } catch (error) {
            console.error("Failed to update stock", error);
            showNotification({ type: 'error', message: "Erreur lors de la mise à jour du stock." });
        }
    };

    const columns: Column<StockItem>[] = [
        { Header: 'ID Lot', accessor: 'lotId' },
        { Header: 'Espèce', accessor: (row) => speciesMap.get(row.speciesId) || 'N/A' },
        { Header: 'SRS', accessor: (row) => srsMap.get(row.srsId) || 'N/A' },
        { Header: 'Quantité Actuelle (kg)', accessor: 'quantityKg', Cell: ({ value }) => (typeof value === 'number' ? value.toFixed(2) : '0.00') },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <button
                    onClick={() => handleOpenModal(row)}
                    className="px-3 py-1 bg-sky-100 text-sky-800 text-sm font-semibold rounded-md hover:bg-sky-200"
                >
                    Ajuster
                </button>
            )
        }
    ];
    
    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Mise à Jour Manuelle du Stock</h1>
            <Card>
                <div className="mb-4">
                    <input
                        type="text"
                        placeholder="Rechercher par lot ou espèce..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full md:w-1/3 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                </div>
                <Table columns={columns} data={filteredStockItems} />
            </Card>

            {isModalOpen && currentItem && (
                <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={`Ajuster le stock pour le lot ${currentItem.lotId}`}>
                    <div className="space-y-4">
                        <div className="p-4 bg-slate-100 rounded-lg text-center">
                            <p className="text-sm text-slate-600">Quantité Actuelle</p>
                            <p className="text-3xl font-bold text-slate-800">{(currentItem.quantityKg ?? 0).toFixed(2)} kg</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="adjustmentType" className="block text-sm font-medium text-slate-700">Type d'ajustement</label>
                                <select 
                                    id="adjustmentType"
                                    value={adjustmentType}
                                    onChange={(e) => setAdjustmentType(e.target.value as 'Ajout' | 'Déduction')}
                                    className="mt-1 block w-full input-field"
                                >
                                    <option>Ajout</option>
                                    <option>Déduction</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="adjustmentQty" className="block text-sm font-medium text-slate-700">Quantité (kg)</label>
                                <input
                                    type="number"
                                    id="adjustmentQty"
                                    value={adjustmentQty}
                                    onChange={(e) => setAdjustmentQty(Math.max(0, e.target.valueAsNumber || 0))}
                                    className="mt-1 block w-full input-field"
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="adjustmentReason" className="block text-sm font-medium text-slate-700">Motif de l'ajustement</label>
                            <textarea
                                id="adjustmentReason"
                                rows={3}
                                value={adjustmentReason}
                                onChange={(e) => setAdjustmentReason(e.target.value)}
                                className="mt-1 block w-full input-field"
                                placeholder="Ex: Perte lors du stockage, correction d'inventaire..."
                            />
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

export default StockUpdate;