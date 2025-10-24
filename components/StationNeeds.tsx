import React, { useState, useMemo, useEffect } from 'react';
import type { MockData, StationSeedNeed, Species, Srs, Role, NotificationType } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
import { addItem, updateItem, deleteItem } from '../services/apiService';
import Spinner from './shared/Spinner';

declare const html2canvas: any;
declare const jspdf: any;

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

interface StationNeedsProps {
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

type SpeciesDetails = {
    currentStock: number;
    lotsInfo: { lotId: string; latestGermination: number | null }[];
    avgGermination: number | null;
    viability: 'Élevée' | 'Moyenne' | 'Faible' | 'N/A';
    averageAnnualExits: number;
    conservationDuration: number | null;
    suggestedQuantity: number;
};

const StationNeeds: React.FC<StationNeedsProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { stationSeedNeeds: allNeeds, species, srs, stockItems, distributions, qualityChecks } = data;
    
    const [filterSrs, setFilterSrs] = useState('all');
    const [filterSpecies, setFilterSpecies] = useState('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState<Partial<StationSeedNeed> | null>(null);
    const [selectedGenus, setSelectedGenus] = useState('');
    const [selectedSpeciesDetails, setSelectedSpeciesDetails] = useState<SpeciesDetails | null>(null);

    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [selectedNeedForDetails, setSelectedNeedForDetails] = useState<StationSeedNeed | null>(null);
    const [isExporting, setIsExporting] = useState(false);
    const [pivotRows, setPivotRows] = useState<'srs' | 'species'>('srs');
    const [pivotCols, setPivotCols] = useState<'srs' | 'species'>('species');


    const { speciesMap, srsMap, genera, speciesByGenus } = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s]));
        const srsMap = new Map(srs.map(s => [s.id, s]));
        const genera = [...new Set(species.map(s => s.genus))].sort();
        const speciesByGenus = new Map<string, Species[]>();
        species.forEach(s => {
            const list = speciesByGenus.get(s.genus) || [];
            list.push(s);
            speciesByGenus.set(s.genus, list);
        });
        return { speciesMap, srsMap, genera, speciesByGenus };
    }, [species, srs]);

    const visibleNeeds = useMemo(() => {
        const isCentral = currentUserRole === 'Central SSP';
        let filtered = allNeeds;

        if (isCentral) {
            if (filterSrs !== 'all') {
                filtered = filtered.filter(need => need.srsId === filterSrs);
            }
        } else {
            const srsId = srsIdMap[currentUserRole!];
            filtered = filtered.filter(need => need.srsId === srsId);
        }

        if (filterSpecies !== 'all') {
            filtered = filtered.filter(need => need.speciesId === filterSpecies);
        }

        return filtered;
    }, [allNeeds, currentUserRole, filterSrs, filterSpecies]);

    const handleOpenModal = (item: StationSeedNeed | null = null) => {
        if (item) {
            const species = speciesMap.get(item.speciesId);
            setSelectedGenus(species?.genus || '');
            setCurrentItem({ ...item });
        } else {
            setSelectedGenus('');
            setCurrentItem({});
        }
        setIsModalOpen(true);
    };

    const handleOpenDetailsModal = (item: StationSeedNeed) => {
        setSelectedNeedForDetails(item);
        setIsDetailsModalOpen(true);
    };

    const handleCloseDetailsModal = () => {
        setIsDetailsModalOpen(false);
        setSelectedNeedForDetails(null);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCurrentItem(null);
        setSelectedGenus('');
        setSelectedSpeciesDetails(null);
    };

    const handleSave = async () => {
        if (!currentItem || !currentItem.speciesId || !currentItem.requestedQuantityKg) {
            showNotification({ message: "Veuillez sélectionner une espèce et saisir une quantité.", type: 'error' });
            return;
        }

        try {
            if (currentItem.id) {
                const { id, ...updates } = currentItem;
                await updateItem('stationSeedNeeds', id, toSnakeCase(updates));
                showNotification({ type: 'success', message: 'Demande mise à jour.'});
            } else {
                const srsId = srsIdMap[currentUserRole!];
                const newNeed = {
                    ...currentItem,
                    id: `ssn-${Date.now()}-${Math.random().toString(16).slice(2)}`,
                    submissionDate: new Date().toISOString().split('T')[0],
                    srsId: srsId,
                } as Omit<StationSeedNeed, 'id'>;
                await addItem('stationSeedNeeds', toSnakeCase(newNeed));
                showNotification({ type: 'success', message: 'Demande enregistrée.'});
            }
            await reloadData();
            handleCloseModal();
        } catch(error) {
            console.error("Failed to save station need", error);
            showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde.'});
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Êtes-vous sûr de vouloir supprimer cette demande ?')) {
            try {
                await deleteItem('stationSeedNeeds', id);
                showNotification({ type: 'info', message: 'Demande supprimée.'});
                await reloadData();
            } catch(error) {
                console.error("Failed to delete station need", error);
                showNotification({ type: 'error', message: 'Erreur lors de la suppression.'});
            }
        }
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        const isNumber = (e.target as HTMLInputElement).type === 'number';
        
        if (name === 'speciesId') {
            updateSpeciesDetails(value);
        }

        setCurrentItem(prev => prev ? { ...prev, [name]: isNumber ? (value === '' ? undefined : parseFloat(value)) : value } : null);
    };

    const handleGenusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedGenus(e.target.value);
        setCurrentItem(prev => prev ? { ...prev, speciesId: '' } : null);
        setSelectedSpeciesDetails(null);
    };
    
    const handleRowChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        if (value === 'srs' || value === 'species') {
            if (value === pivotCols) {
                setPivotCols(pivotRows);
            }
            setPivotRows(value);
        }
    };

    const handleColChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        if (value === 'srs' || value === 'species') {
            if (value === pivotRows) {
                setPivotRows(pivotCols);
            }
            setPivotCols(value);
        }
    };


    const updateSpeciesDetails = (speciesId: string) => {
        if (!speciesId || !currentUserRole || currentUserRole === 'Central SSP') {
            setSelectedSpeciesDetails(null);
            return;
        }
        const srsId = srsIdMap[currentUserRole];
        if (!srsId) return;

        const currentStock = stockItems
            .filter(item => item.srsId === srsId && item.speciesId === speciesId)
            .reduce((sum, item) => sum + item.quantityKg, 0);

        const lotsForSpeciesInSrs = stockItems
            .filter(item => item.srsId === srsId && item.speciesId === speciesId)
            .map(item => item.lotId);
        
        const lotsInfo = [...new Set(lotsForSpeciesInSrs)].map(lotId => {
            const latestCheck = qualityChecks
                .filter(qc => qc.lotId === lotId)
                .sort((a, b) => new Date(b.date).getTime() - new Date(b.date).getTime())[0];
            return { lotId, latestGermination: latestCheck?.germinationRate || null };
        });

        const validGerminations = lotsInfo.map(l => l.latestGermination).filter(g => g !== null) as number[];
        const avgGermination = validGerminations.length > 0 ? validGerminations.reduce((sum, g) => sum + g, 0) / validGerminations.length : null;

        let viability: 'Élevée' | 'Moyenne' | 'Faible' | 'N/A' = 'N/A';
        if (avgGermination) {
            if (avgGermination > 85) viability = 'Élevée';
            else if (avgGermination >= 70) viability = 'Moyenne';
            else viability = 'Faible';
        }

        const threeYearsAgo = new Date();
        threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
        const past3YearExitsTotal = distributions
            .filter(dist => new Date(dist.distributionDate) >= threeYearsAgo)
            .filter(dist => {
                const stockItem = stockItems.find(si => si.id === dist.stockItemId);
                return stockItem && stockItem.srsId === srsId && stockItem.speciesId === speciesId;
            })
            .reduce((sum, dist) => sum + dist.quantityKg, 0);
        
        const averageAnnualExits = past3YearExitsTotal / 3;

        const conservationDuration = speciesMap.get(speciesId)?.conservationDurationYears || null;
        const suggestedQuantity = Math.max(0, averageAnnualExits - currentStock);

        const details = { currentStock, lotsInfo, avgGermination, viability, averageAnnualExits, conservationDuration, suggestedQuantity };
        setSelectedSpeciesDetails(details);
        setCurrentItem(prev => ({
            ...prev,
            outgoingQuantity3YearsKg: parseFloat(details.averageAnnualExits.toFixed(2)),
            oldStockGerminationRate: details.avgGermination ? parseFloat(details.avgGermination.toFixed(2)) : 0,
            requestedQuantityKg: parseFloat(details.suggestedQuantity.toFixed(2)),
        }));
    };

    const baseColumns: Column<StationSeedNeed>[] = [
        { Header: 'Espèce', accessor: (row) => speciesMap.get(row.speciesId)?.commonName || 'N/A' },
        { Header: 'Qté Demandée (kg)', accessor: 'requestedQuantityKg' },
        { Header: 'Durée Conserv. Espèce (ans)', accessor: (row) => speciesMap.get(row.speciesId)?.conservationDurationYears || 'N/A' },
        { Header: 'Moy. Sorties (kg/an)', accessor: (row) => row.outgoingQuantity3YearsKg != null ? row.outgoingQuantity3YearsKg.toFixed(2) : 'N/A' },
        { Header: 'Taux Germ. Stock (%)', accessor: 'oldStockGerminationRate' },
        { Header: 'Date Soumission', accessor: 'submissionDate' },
    ];

    const centralColumns: Column<StationSeedNeed>[] = [
        { Header: 'Station SRS', accessor: (row) => srsMap.get(row.srsId)?.name || 'N/A' },
        { Header: 'Espèce', accessor: (row) => speciesMap.get(row.speciesId)?.commonName || 'N/A' },
        { Header: 'Qté Demandée (kg)', accessor: 'requestedQuantityKg' },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <button onClick={() => handleOpenDetailsModal(row)} className="px-3 py-1 bg-rose-100 text-rose-800 text-sm font-semibold rounded-md hover:bg-rose-200">
                    Voir Détails
                </button>
            )
        }
    ];

    const srsColumns: Column<StationSeedNeed>[] = [
        ...baseColumns,
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <div className="flex space-x-2">
                    <button onClick={() => handleOpenModal(row)} className="text-blue-600 hover:text-blue-900" title="Modifier"><PencilIcon /></button>
                    <button onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-900" title="Supprimer"><TrashIcon /></button>
                </div>
            )
        }
    ];

    const isCentral = currentUserRole === 'Central SSP';
    
    // --- Pivot Table Logic ---
    const pivotData = useMemo(() => {
        if (!isCentral) return null;

        const allowedSrs = srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name));
        const allowedSrsIds = new Set(allowedSrs.map(s => s.id));
        const filteredNeeds = allNeeds.filter(need => allowedSrsIds.has(need.srsId));

        const rowDimension = pivotRows;
        const colDimension = pivotCols;

        const getRowKey = (need: StationSeedNeed) => rowDimension === 'srs' ? need.srsId : need.speciesId;
        const getRowName = (key: string) => rowDimension === 'srs' ? srsMap.get(key)?.name : speciesMap.get(key)?.commonName;
        const getColKey = (need: StationSeedNeed) => colDimension === 'srs' ? need.srsId : need.speciesId;
        const getColName = (key: string) => colDimension === 'srs' ? srsMap.get(key)?.name : speciesMap.get(key)?.commonName;

        const rowHeaders = [...new Set(filteredNeeds.map(getRowKey))]
            // FIX: Explicitly type 'key' as string to resolve type inference issue.
            .map((key: string) => ({ id: key, name: getRowName(key) }))
            .filter((item): item is { id: string, name: string } => !!item.name)
            .sort((a, b) => a.name.localeCompare(b.name));

        const colHeaders = [...new Set(filteredNeeds.map(getColKey))]
            // FIX: Explicitly type 'key' as string to resolve type inference issue.
            .map((key: string) => ({ id: key, name: getColName(key) }))
            .filter((item): item is { id: string, name: string } => !!item.name)
            .sort((a, b) => a.name.localeCompare(b.name));
        
        const dataGrid = rowHeaders.map(rowItem => {
            const row: { [key: string]: string | number } = { 'rowName': rowItem.name!, 'rowId': rowItem.id };
            let total = 0;
            colHeaders.forEach(colItem => {
                const quantity = filteredNeeds
                    .filter(n => getRowKey(n) === rowItem.id && getColKey(n) === colItem.id)
                    .reduce((sum, n) => sum + n.requestedQuantityKg, 0);
                row[colItem.id] = quantity;
                total += quantity;
            });
            row['Total'] = total;
            return row;
        });

        const totalsRow: { [key: string]: string | number } = { 'rowName': 'Total', 'rowId': 'total-row' };
        let grandTotal = 0;
        colHeaders.forEach(colItem => {
            const total = dataGrid.reduce((sum, row) => sum + (row[colItem.id] as number), 0);
            totalsRow[colItem.id] = total;
            grandTotal += total;
        });
        totalsRow['Total'] = grandTotal;

        return { rowHeaders, colHeaders, dataGrid, totalsRow };
    }, [isCentral, allNeeds, srs, srsMap, speciesMap, pivotRows, pivotCols]);
    
    const exportToCsv = () => {
        if (!pivotData) return;
        const { colHeaders, dataGrid, totalsRow } = pivotData;
        
        const rowHeaderTitle = pivotRows === 'srs' ? 'Station SRS' : 'Espèce';
        const headers = [rowHeaderTitle, ...colHeaders.map(s => s.name), 'Total'];
        const rows = [...dataGrid, totalsRow].map(row => {
            const values = [row.rowName, ...colHeaders.map(s => (row[s.id] as number).toFixed(2)), (row.Total as number).toFixed(2)];
            return values.join(';');
        });

        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(';'), ...rows].join('\n');
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "TDC_programme_recolte.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportToPdf = async () => {
        const input = document.getElementById('pivot-table-area');
        if (!input) return;
        setIsExporting(true);
        
        const title = input.querySelector('h2');
        if(title) title.classList.remove('hidden');

        try {
            const { jsPDF } = jspdf;
            const canvas = await html2canvas(input, { scale: 2 });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: 'a4' });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const imgProps= pdf.getImageProperties(imgData);
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
            
            pdf.addImage(imgData, 'PNG', 20, 20, pdfWidth - 40, pdfHeight - 40);
            pdf.save(`TDC_programme_recolte.pdf`);
        } catch (error) {
            console.error("PDF Export Error:", error);
        } finally {
            if(title) title.classList.add('hidden');
            setIsExporting(false);
        }
    };


    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">
                Programme de Récolte
            </h1>
            <Card>
                <div className="flex justify-between items-start mb-4">
                    {isCentral && (
                        <div className="flex gap-4">
                             <div>
                                <label htmlFor="srsFilter" className="block text-sm font-medium text-slate-700">Filtrer par Station</label>
                                <select id="srsFilter" value={filterSrs} onChange={e => setFilterSrs(e.target.value)} className="mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500">
                                    <option value="all">Toutes les stations</option>
                                    {srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                            </div>
                             <div>
                                <label htmlFor="speciesFilter" className="block text-sm font-medium text-slate-700">Filtrer par Espèce</label>
                                <select id="speciesFilter" value={filterSpecies} onChange={e => setFilterSpecies(e.target.value)} className="mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500">
                                    <option value="all">Toutes les espèces</option>
                                    {[...new Set(allNeeds.map(n => n.speciesId))].map(id => speciesMap.get(id)).filter(Boolean).map(s => <option key={s!.id} value={s!.id}>{s!.commonName}</option>)}
                                </select>
                            </div>
                        </div>
                    )}
                    {!isCentral && (
                         <button 
                            onClick={() => handleOpenModal()}
                            className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700 transition-colors shadow focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2">
                            Nouvelle Demande
                        </button>
                    )}
                </div>
                <Table columns={isCentral ? centralColumns : srsColumns} data={visibleNeeds} />
            </Card>

            {isCentral && pivotData && (
                <Card>
                    <div className="flex justify-between items-center mb-4">
                         <h2 className="text-xl font-semibold text-slate-700">Tableau Croisé Dynamique des Demandes (kg)</h2>
                         <div className="flex gap-2">
                            <button onClick={exportToCsv} className="px-3 py-1.5 text-sm bg-emerald-600 text-white rounded-md hover:bg-emerald-700 flex items-center"><FileExcelIcon className="mr-1.5"/>Exporter CSV</button>
                            <button onClick={exportToPdf} disabled={isExporting} className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 flex items-center disabled:bg-red-400">
                                {isExporting ? <Spinner/> : <FilePdfIcon className="mr-1.5"/>}
                                {isExporting ? "Génération..." : "Exporter PDF"}
                            </button>
                         </div>
                    </div>
                     <div className="flex items-center gap-6 mb-4 p-4 bg-slate-50 rounded-lg border">
                        <div className="flex items-center gap-2">
                            <label htmlFor="pivot-rows" className="text-sm font-medium text-slate-700">Lignes :</label>
                            <select id="pivot-rows" value={pivotRows} onChange={handleRowChange} className="px-2 py-1 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-rose-500">
                                <option value="srs">Station SRS</option>
                                <option value="species">Espèce</option>
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <label htmlFor="pivot-cols" className="text-sm font-medium text-slate-700">Colonnes :</label>
                            <select id="pivot-cols" value={pivotCols} onChange={handleColChange} className="px-2 py-1 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-rose-500">
                                <option value="species">Espèce</option>
                                <option value="srs">Station SRS</option>
                            </select>
                        </div>
                    </div>
                    <div id="pivot-table-area" className="overflow-x-auto">
                        <h2 className="text-xl font-bold text-center my-4 hidden">Tableau Croisé Dynamique des Demandes (kg)</h2>
                        <table className="min-w-full text-sm border-collapse border border-slate-300">
                            <thead>
                                <tr className="bg-slate-100">
                                    <th className="p-2 border border-slate-300 font-semibold text-left">{pivotRows === 'srs' ? 'Station SRS' : 'Espèce'}</th>
                                    {pivotData.colHeaders.map(s => <th key={s.id} className="p-2 border border-slate-300 font-semibold">{s.name}</th>)}
                                    <th className="p-2 border border-slate-300 font-semibold bg-slate-200">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pivotData.dataGrid.map(row => (
                                    <tr key={row.rowId as string} className="hover:bg-slate-50">
                                        <td className="p-2 border border-slate-300 font-semibold">{row.rowName}</td>
                                        {pivotData.colHeaders.map(s => <td key={s.id} className="p-2 border border-slate-300 text-right">{(row[s.id] as number) > 0 ? (row[s.id] as number).toFixed(2) : '-'}</td>)}
                                        <td className="p-2 border border-slate-300 text-right font-bold bg-slate-200">{(row.Total as number).toFixed(2)}</td>
                                    </tr>
                                ))}
                                <tr className="bg-slate-200 font-bold">
                                    <td className="p-2 border border-slate-300">Total</td>
                                    {pivotData.colHeaders.map(s => <td key={s.id} className="p-2 border border-slate-300 text-right">{(pivotData.totalsRow[s.id] as number).toFixed(2)}</td>)}
                                    <td className="p-2 border border-slate-300 text-right">{(pivotData.totalsRow.Total as number).toFixed(2)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {isDetailsModalOpen && selectedNeedForDetails && (
                <Modal isOpen={isDetailsModalOpen} onClose={handleCloseDetailsModal} title={`Détails de la demande de ${srsMap.get(selectedNeedForDetails.srsId)?.name}`}>
                     <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                        <DetailItem label="Espèce" value={speciesMap.get(selectedNeedForDetails.speciesId)?.commonName} />
                        <DetailItem label="Quantité Demandée" value={`${selectedNeedForDetails.requestedQuantityKg} kg`} />
                        <DetailItem label="Date de Soumission" value={new Date(selectedNeedForDetails.submissionDate).toLocaleDateString('fr-FR')} />
                        <DetailItem label="Durée de Conservation de l'Espèce" value={`${speciesMap.get(selectedNeedForDetails.speciesId)?.conservationDurationYears || 'N/A'} ans`} />
                        <DetailItem label="Moyenne des Sorties (3 ans)" value={selectedNeedForDetails.outgoingQuantity3YearsKg != null ? `${selectedNeedForDetails.outgoingQuantity3YearsKg.toFixed(2)} kg/an` : 'N/A'} />
                        <DetailItem label="Taux de Germination du Stock Actuel" value={selectedNeedForDetails.oldStockGerminationRate != null ? `${selectedNeedForDetails.oldStockGerminationRate} %` : 'N/A'} />
                    </dl>
                </Modal>
            )}

            {!isCentral && isModalOpen && currentItem && (
                 <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={currentItem.id ? 'Modifier la Demande' : 'Nouvelle Demande'}>
                     <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div>
                                <label className="block text-sm font-medium text-slate-700">Genre</label>
                                <select value={selectedGenus} onChange={handleGenusChange} className="mt-1 block w-full input-field">
                                    <option value="">Sélectionner un genre</option>
                                    {genera.map(g => <option key={g} value={g}>{g}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="speciesId" className="block text-sm font-medium text-slate-700">Espèce</label>
                                <select name="speciesId" value={currentItem.speciesId || ''} onChange={handleInputChange} disabled={!selectedGenus} className="mt-1 block w-full input-field disabled:bg-slate-50">
                                    <option value="">Sélectionner une espèce</option>
                                    {selectedGenus && speciesByGenus.get(selectedGenus)?.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}
                                </select>
                            </div>
                        </div>

                        {selectedSpeciesDetails && (
                            <Card className="bg-slate-50">
                                <h3 className="text-md font-semibold text-slate-700 mb-3">Analyse du Stock Actuel</h3>
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm mb-3">
                                    <div><span className="font-semibold">Stock Actuel:</span> {selectedSpeciesDetails.currentStock.toFixed(2)} kg</div>
                                    <div><span className="font-semibold">Viabilité:</span> <span className={`font-bold ${selectedSpeciesDetails.viability === 'Élevée' ? 'text-green-600' : selectedSpeciesDetails.viability === 'Moyenne' ? 'text-amber-600' : 'text-red-600'}`}>{selectedSpeciesDetails.viability}</span></div>
                                </div>
                                {selectedSpeciesDetails.lotsInfo.length > 0 && (
                                    <div className="text-sm">
                                        <p className="font-semibold mb-1">Lots en stock pour cette espèce :</p>
                                        <ul className="list-disc list-inside text-slate-600">
                                            {selectedSpeciesDetails.lotsInfo.map(l => (
                                                <li key={l.lotId}>{l.lotId} (Dernier TG: {l.latestGermination ? `${l.latestGermination}%` : 'N/A'})</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </Card>
                        )}
                        
                         <div>
                            <label htmlFor="requestedQuantityKg" className="block text-sm font-medium text-slate-700">Quantité de Semences Demandée (kg)</label>
                            <input type="number" name="requestedQuantityKg" value={currentItem.requestedQuantityKg || ''} onChange={handleInputChange} className="mt-1 block w-full input-field"/>
                            {selectedSpeciesDetails && (
                                <p className="text-sm text-rose-600 mt-1">Suggestion de quantité (basée sur la moyenne des sorties et le stock): {selectedSpeciesDetails.suggestedQuantity.toFixed(2)} kg</p>
                            )}
                        </div>
                        <fieldset className="p-4 border rounded-md">
                            <legend className="px-2 font-semibold text-slate-700">Données de Calcul</legend>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Durée Conserv. (ans)</label>
                                    <input type="text" readOnly value={selectedSpeciesDetails?.conservationDuration || 'N/A'} className="mt-1 block w-full input-field bg-slate-100 cursor-not-allowed"/>
                                </div>
                                <div>
                                    <label htmlFor="outgoingQuantity3YearsKg" className="block text-sm font-medium text-slate-700">Moyenne sorties annuelles (3 ans)</label>
                                    <input type="number" name="outgoingQuantity3YearsKg" value={currentItem.outgoingQuantity3YearsKg || ''} onChange={handleInputChange} className="mt-1 block w-full input-field"/>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Taux Germ. moyen (%)</label>
                                    <input type="text" readOnly value={currentItem.oldStockGerminationRate != null ? currentItem.oldStockGerminationRate.toFixed(2) : ''} className="mt-1 block w-full input-field bg-slate-100 cursor-not-allowed"/>
                                </div>
                            </div>
                        </fieldset>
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

// --- Helper & Icon Components ---
const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div className="border-b border-slate-200 pb-2">
        <dt className="text-sm font-medium text-slate-500">{label}</dt>
        <dd className="mt-1 text-md font-semibold text-slate-900">{value || 'N/A'}</dd>
    </div>
);
const PencilIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>);
const TrashIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>);
const FileExcelIcon: React.FC<{ className?: string }> = ({ className }) => (<svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${className}`} viewBox="0 0 20 20" fill="currentColor"><path d="M2 3a1 1 0 011-1h14a1 1 0 011 1v14a1 1 0 01-1-1H3a1 1 0 01-1-1V3zm3 4a.5.5 0 000 1h10a.5.5 0 000-1H5zM5 11a.5.5 0 000 1h4a.5.5 0 000-1H5zm6 0a.5.5 0 000 1h4a.5.5 0 000-1h-4z" /></svg>);
const FilePdfIcon: React.FC<{ className?: string }> = ({ className }) => (<svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${className}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2H4zm3 4a1 1 0 011-1h.5a1 1 0 011 1v.5a.5.5 0 00.5.5h1a.5.5 0 00.5-.5V7a1 1 0 112 0v.5a.5.5 0 00.5.5h.5a1 1 0 110 2h-1.5a1.5 1.5 0 010-3H8a1 1 0 011-1h.5a1 1 0 110 2H8a1 1 0 01-1-1V7zm5 0a1 1 0 011-1h1a1 1 0 110 2h-1a1 1 0 01-1-1zM7 11a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" /></svg>);

export default StationNeeds;