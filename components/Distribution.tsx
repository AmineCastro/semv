import React, { useState, useMemo, useEffect } from 'react';
import type { MockData, Distribution, Species, Role, StockItem, SeedRequest, Lot, QualityCheck, NotificationType, SeedRequestItem } from '../types';
import Card from './shared/Card';
import { updateItem, addItems, deleteItem } from '../services/apiService';
import Table from './shared/Table';
import type { Column } from './shared/Table';

interface StockExitsProps {
    data: MockData;
    reloadData: () => Promise<void>;
    currentUserRole: Role;
    showNotification: (notification: NotificationType) => void;
}

type View = 'pending' | 'report' | 'history';

const getBeneficiaryFromDestination = (destination: string): string => {
    if (destination.includes('(Demande:')) {
        return destination.split('(Demande:')[0].trim();
    }
    if (destination.startsWith('Ajustement manuel:')) {
        return 'Ajustement manuel';
    }
    return destination;
};

// FIX: Explicitly define HistoryRow to avoid issues with type inference from useMemo.
type HistoryRow = Distribution & {
    lotId: string;
    speciesName: string;
    speciesGroup: string;
};

const StockExits: React.FC<StockExitsProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { species, stockItems, seedRequests, lots, qualityChecks, prestataires, seedRequestItems, distributions } = data;
    const [selectedItem, setSelectedItem] = useState<SeedRequestItem | null>(null);
    const [quantitiesToUse, setQuantitiesToUse] = useState<Record<string, number>>({});
    const [releasedQuantity, setReleasedQuantity] = useState<number>(0);
    const [view, setView] = useState<View>('pending');

    const [pendingFilterBeneficiary, setPendingFilterBeneficiary] = useState('all');
    const [pendingFilterSpecies, setPendingFilterSpecies] = useState('all');
    
    // State for the report view
    const [reportYear, setReportYear] = useState(new Date().getFullYear());
    const [reportMonth, setReportMonth] = useState(new Date().getMonth() + 1); // 1-12


    const { speciesMap, requestMap, prestataireMap, latestQcMap } = useMemo(() => ({
        speciesMap: new Map<string, Species>(species.map(s => [s.id, s])),
        requestMap: new Map<string, SeedRequest>(seedRequests.map(r => [r.id, r])),
        prestataireMap: new Map<string, string>(prestataires.map(p => [p.id, p.name])),
        latestQcMap: new Map<string, QualityCheck>(
            Object.entries(
                qualityChecks.reduce((acc, qc) => {
                    if (!acc[qc.lotId] || new Date(qc.date) > new Date(acc[qc.lotId].date)) {
                        acc[qc.lotId] = qc;
                    }
                    return acc;
                }, {} as Record<string, QualityCheck>)
            )
        ),
    }), [species, seedRequests, prestataires, qualityChecks]);

    const getBeneficiaryName = (request: SeedRequest) => {
        switch (request.beneficiaryType) {
            case 'Entrepreneur': return `Entrepreneur: ${prestataireMap.get(request.prestataireId || '') || 'Inconnu'}`;
            case 'Autre': return request.beneficiaryName || 'Autre';
            case 'CRF': return 'CRF';
            default: return 'N/A';
        }
    };

    const pendingRequestItems = useMemo(() =>
        seedRequestItems.filter(item => {
            const parentRequest = requestMap.get(item.seedRequestId);
            return parentRequest && parentRequest.status === 'Validé' && item.status === 'En attente';
        })
        .sort((a, b) => {
            const reqA = requestMap.get(a.seedRequestId);
            const reqB = requestMap.get(b.seedRequestId);
            return new Date(reqA?.requestDate || 0).getTime() - new Date(reqB?.requestDate || 0).getTime();
        })
    , [seedRequestItems, requestMap]);

    const pendingFilterOptions = useMemo(() => {
        const beneficiaries = new Set<string>();
        const speciesSet = new Set<string>();
        pendingRequestItems.forEach(item => {
            const parentRequest = requestMap.get(item.seedRequestId);
            if (parentRequest) {
                beneficiaries.add(getBeneficiaryName(parentRequest));
            }
            const speciesInfo = speciesMap.get(item.speciesId);
            if (speciesInfo) {
                speciesSet.add(speciesInfo.commonName);
            }
        });
        return {
            beneficiaries: Array.from(beneficiaries).sort(),
            species: Array.from(speciesSet).sort()
        };
    }, [pendingRequestItems, requestMap, speciesMap]);
    
    const filteredPendingRequestItems = useMemo(() => {
        return pendingRequestItems.filter(item => {
            const parentRequest = requestMap.get(item.seedRequestId);
            const speciesInfo = speciesMap.get(item.speciesId);

            const beneficiaryMatch = pendingFilterBeneficiary === 'all' || (parentRequest && getBeneficiaryName(parentRequest) === pendingFilterBeneficiary);
            const speciesMatch = pendingFilterSpecies === 'all' || (speciesInfo && speciesInfo.commonName === pendingFilterSpecies);

            return beneficiaryMatch && speciesMatch;
        });
    }, [pendingRequestItems, pendingFilterBeneficiary, pendingFilterSpecies, requestMap, speciesMap]);
    
    const availableLotsForItem = useMemo(() => {
        if (!selectedItem) return [];
        return stockItems
            .filter(si => si.speciesId === selectedItem.speciesId && si.status === 'Disponible' && si.quantityKg > 0)
            .map(si => ({
                ...si,
                quality: latestQcMap.get(si.lotId),
            }))
            .sort((a, b) => (b.quality?.germinationRate ?? 0) - (a.quality?.germinationRate ?? 0));
    }, [selectedItem, stockItems, latestQcMap]);

    const seedingRate = useMemo(() => {
        if (!selectedItem || availableLotsForItem.length === 0) {
            return null;
        }
        const bestLot = availableLotsForItem[0];
        const qc = bestLot.quality;
        if (qc && qc.germinationRate != null && qc.germinationRate > 0) {
            // T_ensem = ceil(1 / (FG / 100))
            const rate = Math.ceil(1 / (qc.germinationRate / 100));
            return rate;
        }
        return null;
    }, [selectedItem, availableLotsForItem]);

    useEffect(() => {
        if (selectedItem) {
            let suggestedQty = selectedItem.quantityKg;

            // If there are lots available for this species, calculate the suggested
            // quantity to release based on the quality of the best lot.
            if (availableLotsForItem.length > 0) {
                const bestLot = availableLotsForItem[0]; // Lots are sorted by germination rate
                const qc = bestLot.quality;
                
                // Apply the formula: Kg_brut = Qté_demandée / ((Pureté / 100) * (FG / 100))
                if (qc && qc.germinationRate != null && qc.purity != null) {
                    const purityRatio = qc.purity / 100;
                    const germinationRatio = qc.germinationRate / 100;
                    
                    // Avoid division by zero
                    if (purityRatio > 0 && germinationRatio > 0) {
                        const kgBrut = selectedItem.quantityKg / (purityRatio * germinationRatio);
                        suggestedQty = parseFloat(kgBrut.toFixed(2));
                    }
                }
            }
            setReleasedQuantity(suggestedQty);
        }
    }, [selectedItem, availableLotsForItem]);

    const handleSelectItem = (item: SeedRequestItem) => {
        setSelectedItem(item);
        setQuantitiesToUse({});
    };

    const handleQuantityChange = (stockItemId: string, value: number) => {
        const stockItem = availableLotsForItem.find(l => l.id === stockItemId);
        if (!stockItem) return;
        const newQuantity = Math.max(0, Math.min(stockItem.quantityKg, value));
        setQuantitiesToUse(prev => ({ ...prev, [stockItemId]: newQuantity }));
    };

    const handleFulfillItem = async () => {
        if (!selectedItem) return;
        // FIX: Operator '<=' cannot be applied to types 'unknown' and 'number'. By explicitly typing the reduce arguments, `totalSelected` is correctly inferred as a number.
        const totalSelected = Object.values(quantitiesToUse).reduce((sum: number, qty: number) => sum + qty, 0);

        if (totalSelected <= 0) {
            showNotification({ type: 'error', message: "La quantité sélectionnée doit être supérieure à zéro." });
            return;
        }

        const stockUpdates: Promise<any>[] = [];
        const distributionsToCreate: Omit<Distribution, 'id'>[] = [];
        const parentRequest = requestMap.get(selectedItem.seedRequestId);
        if (!parentRequest) return;
        
        const beneficiaryName = getBeneficiaryName(parentRequest);

        for (const [stockItemId, quantity] of Object.entries(quantitiesToUse)) {
            if (Number(quantity) > 0) {
                const stockItem = stockItems.find(si => si.id === stockItemId);
                if (stockItem) {
                    stockUpdates.push(updateItem('stockItems', stockItemId, { quantityKg: stockItem.quantityKg - Number(quantity) }));
                    distributionsToCreate.push({
                        stockItemId,
                        quantityKg: Number(quantity),
                        destination: `${beneficiaryName} (Demande: ${parentRequest.id})`,
                        distributionDate: new Date().toISOString().split('T')[0],
                        seedRequestItemId: selectedItem.id,
                    });
                }
            }
        }

        try {
            await Promise.all(stockUpdates);
            if (distributionsToCreate.length > 0) {
                const newDistributionsWithIds = distributionsToCreate.map((dist, index) => ({
                    ...dist,
                    id: `dist-${Date.now()}-${index}`
                }));
                await addItems('distributions', newDistributionsWithIds);
            }
            await updateItem('seedRequestItems', selectedItem.id, { status: 'Traité' });
            
            const allItemsForRequest = seedRequestItems.filter(i => i.seedRequestId === parentRequest.id);
            const areAllItemsTraite = allItemsForRequest.every(i => i.id === selectedItem.id ? true : i.status === 'Traité');

            if (areAllItemsTraite) {
                await updateItem('seedRequests', parentRequest.id, { status: 'Traité' });
            }

            showNotification({ type: 'success', message: 'Article de demande traité with succès.' });
            setSelectedItem(null);
            await reloadData();
        } catch (error) {
            showNotification({ type: 'error', message: 'Erreur lors du traitement de l\'article.' });
        }
    };
    
    // FIX: Operator '>' cannot be applied to types 'unknown' and 'number'. By explicitly typing the reduce arguments, `totalSelected` is correctly inferred as a number.
    const totalSelected = Object.values(quantitiesToUse).reduce((sum: number, qty: number) => sum + qty, 0);
    const isFulfilled = selectedItem && totalSelected > 0;
    
    const distributionHistory: HistoryRow[] = useMemo(() => distributions
        .map(dist => {
            const stockItem = stockItems.find(si => si.id === dist.stockItemId);
            const species = stockItem ? speciesMap.get(stockItem.speciesId) : null;
            return {
                ...dist,
                lotId: stockItem?.lotId || 'N/A',
                speciesName: species?.commonName || 'N/A',
                speciesGroup: species?.group || 'Non classé',
            };
        })
        .sort((a,b) => new Date(b.distributionDate).getTime() - new Date(a.distributionDate).getTime()), 
    [distributions, stockItems, speciesMap]);

    const handleCancelDistribution = async (distribution: HistoryRow) => {
        if (window.confirm(`Êtes-vous sûr de vouloir annuler cette sortie de ${distribution.quantityKg} kg? Le stock sera réajusté.`)) {
            try {
                const stockItem = stockItems.find(si => si.id === distribution.stockItemId);
                if (!stockItem) {
                    showNotification({ type: 'error', message: "Article de stock d'origine introuvable." });
                    return;
                }
    
                // Add quantity back to stock item
                // FIX: Use Number() to ensure type safety in arithmetic operation.
                await updateItem('stockItems', stockItem.id, { quantityKg: Number(stockItem.quantityKg) + Number(distribution.quantityKg) });
    
                // Delete the distribution record
                await deleteItem('distributions', distribution.id);
                
                // Check and revert seedRequestItem status if needed
                if (distribution.seedRequestItemId) {
                    const requestItem = seedRequestItems.find(sri => sri.id === distribution.seedRequestItemId);
                    const otherDistributions = distributions.filter(d => d.seedRequestItemId === distribution.seedRequestItemId && d.id !== distribution.id);

                    if (requestItem && requestItem.status === 'Traité' && otherDistributions.length === 0) {
                        await updateItem('seedRequestItems', distribution.seedRequestItemId, { status: 'En attente' });
                        
                        // Check and revert parent request status
                        const parentRequest = requestMap.get(requestItem.seedRequestId);
                        if (parentRequest && parentRequest.status === 'Traité') {
                             await updateItem('seedRequests', parentRequest.id, { status: 'Validé' });
                        }
                    }
                }
    
                showNotification({ type: 'success', message: 'Sortie annulée et stock restauré.' });
                await reloadData();
            } catch (error) {
                console.error("Failed to cancel distribution", error);
                showNotification({ type: 'error', message: "Erreur lors de l'annulation de la sortie." });
            }
        }
    };

    const historyColumns: Column<HistoryRow>[] = [
        { Header: 'Date de sortie', accessor: 'distributionDate' },
        { Header: 'N° du lot', accessor: 'lotId' },
        { Header: 'Espèce', accessor: 'speciesName' },
        { Header: 'Quantité (Kg)', accessor: 'quantityKg', Cell: ({ value }) => (value as number).toFixed(2) },
        { Header: 'Destination', accessor: 'destination' },
        { 
            Header: 'Actions', 
            accessor: 'id',
            Cell: ({ row }) => {
                if(row.destination.startsWith('Ajustement manuel:')) {
                    return <span className="text-xs text-slate-400">Non annulable</span>;
                }
                return (
                    <button 
                        onClick={() => handleCancelDistribution(row)}
                        className="px-3 py-1 bg-red-100 text-red-800 text-sm font-semibold rounded-md hover:bg-red-200"
                        title="Annuler la sortie"
                    >
                        Annuler
                    </button>
                );
            }
        }
    ];

    
    const availableYears = useMemo(() => {
        const years = new Set(distributionHistory.map(d => new Date(d.distributionDate).getFullYear()));
        return Array.from(years).sort((a, b) => b - a);
    }, [distributionHistory]);

    const reportData = useMemo(() => {
        const filtered = distributionHistory.filter(dist => {
            const date = new Date(dist.distributionDate);
            return date.getFullYear() === reportYear && (date.getMonth() + 1) === reportMonth;
        });

        // FIX: Explicitly type the accumulator to fix cascading 'unknown' types.
        const groupedByGroup = filtered.reduce((acc: Record<string, HistoryRow[]>, dist: HistoryRow) => {
            const group = dist.speciesGroup;
            if (!acc[group]) acc[group] = [];
            acc[group].push(dist);
            return acc;
        }, {} as Record<string, HistoryRow[]>);

        const finalStructure = Object.entries(groupedByGroup).map(([groupName, distsInGroup]) => {
            // FIX: Explicitly type the accumulator.
            const groupedByBeneficiary = distsInGroup.reduce((acc: Record<string, HistoryRow[]>, dist: HistoryRow) => {
                const beneficiary = getBeneficiaryFromDestination(dist.destination);
                if (!acc[beneficiary]) acc[beneficiary] = [];
                acc[beneficiary].push(dist);
                return acc;
            }, {} as Record<string, HistoryRow[]>);

            const beneficiaries = Object.entries(groupedByBeneficiary).map(([beneficiaryName, distributions]) => ({
                beneficiaryName,
                distributions: distributions.sort((a, b) => a.speciesName.localeCompare(b.speciesName)),
                // FIX: Explicitly type the accumulator to prevent subtotal from being 'unknown'.
                subtotal: distributions.reduce((sum: number, d) => sum + d.quantityKg, 0)
            })).sort((a,b) => a.beneficiaryName.localeCompare(b.beneficiaryName));

            return {
                groupName,
                beneficiaries,
                // FIX: Explicitly type the accumulator to prevent groupTotal from being 'unknown'.
                groupTotal: beneficiaries.reduce((sum: number, b) => sum + b.subtotal, 0)
            };
        }).sort((a,b) => a.groupName.localeCompare(b.groupName));

        // FIX: Explicitly type the accumulator to prevent grandTotal from being 'unknown'.
        const grandTotal = finalStructure.reduce((sum: number, g) => sum + g.groupTotal, 0);

        return { finalStructure, grandTotal };

    }, [distributionHistory, reportYear, reportMonth]);


    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold text-slate-800">Sorties de Stock</h1>
                <div className="flex items-center p-1 bg-slate-200 rounded-lg">
                    <button onClick={() => setView('pending')} className={`px-4 py-1.5 text-sm font-semibold rounded-md ${view === 'pending' ? 'bg-white shadow' : 'text-slate-600'}`}>Demandes à traiter</button>
                    <button onClick={() => setView('report')} className={`px-4 py-1.5 text-sm font-semibold rounded-md ${view === 'report' ? 'bg-white shadow' : 'text-slate-600'}`}>Etat de sorties</button>
                    <button onClick={() => setView('history')} className={`px-4 py-1.5 text-sm font-semibold rounded-md ${view === 'history' ? 'bg-white shadow' : 'text-slate-600'}`}>Historique des sorties</button>
                </div>
            </div>
            
            {view === 'pending' ? (
                <div className="flex gap-6 h-[calc(100vh-11rem)]">
                    <div className="w-1/3 flex flex-col"><Card className="flex-grow flex flex-col">
                        <h2 className="text-xl font-semibold text-slate-700 mb-4">Demandes Validées</h2>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                            <div>
                                <label htmlFor="beneficiary-filter" className="text-xs text-slate-500">Bénéficiaire</label>
                                <select id="beneficiary-filter" value={pendingFilterBeneficiary} onChange={e => setPendingFilterBeneficiary(e.target.value)} className="w-full p-1.5 border border-slate-300 rounded-md text-sm">
                                    <option value="all">Tous</option>
                                    {pendingFilterOptions.beneficiaries.map(b => <option key={b} value={b}>{b}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="species-filter" className="text-xs text-slate-500">Espèce</label>
                                <select id="species-filter" value={pendingFilterSpecies} onChange={e => setPendingFilterSpecies(e.target.value)} className="w-full p-1.5 border border-slate-300 rounded-md text-sm">
                                    <option value="all">Toutes</option>
                                    {pendingFilterOptions.species.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="flex-grow overflow-y-auto -mx-4 px-4">{filteredPendingRequestItems.length > 0 ? <ul className="space-y-3">{filteredPendingRequestItems.map(item => (<li key={item.id}><button onClick={() => handleSelectItem(item)} className={`w-full text-left p-4 rounded-lg border-2 transition-all ${selectedItem?.id === item.id ? 'bg-sky-50 border-sky-500 shadow-lg' : 'bg-slate-50 border-transparent hover:bg-slate-100 hover:border-slate-300'}`}><div className="flex justify-between items-start"><p className="font-bold text-slate-800 text-lg">{speciesMap.get(item.speciesId)?.commonName}</p><p className="font-bold text-sky-600 text-lg">{item.quantityKg} kg</p></div><p className="text-sm text-slate-500 mt-1">Bénéficiaire: {getBeneficiaryName(requestMap.get(item.seedRequestId)!)}</p><p className="text-xs text-slate-400 mt-1">Demande: {item.seedRequestId}</p></button></li>))}</ul> : <div className="flex items-center justify-center h-full text-slate-500"><p>Aucune demande en attente.</p></div>}</div></Card></div>
                    <div className="w-2/3 flex flex-col"><Card className="flex-grow flex flex-col">{!selectedItem ? <div className="flex items-center justify-center h-full text-slate-500 text-center"><p className="text-lg">Sélectionnez une demande à gauche.</p></div> : <div className="flex flex-col h-full"><h2 className="text-xl font-bold text-slate-800 mb-2">Traitement: {speciesMap.get(selectedItem.speciesId)?.commonName}</h2><div className="grid grid-cols-3 gap-4 bg-slate-50 p-4 rounded-lg mb-4 items-center">
                                <div title="Nombre de graines à semer par emplacement, calculé sur la base de la faculté germinative du meilleur lot disponible.">
                                    <label className="text-sm text-slate-600 flex items-center">Taux d'ensemencement <InfoIcon/></label>
                                    <p className="font-bold text-2xl text-slate-800">{seedingRate ? `${seedingRate} graines/poquet` : 'N/A'}</p>
                                </div>
                                <div>
                                    <label className="text-sm text-slate-600">Qté Demandée (utile)</label>
                                    <p className="font-bold text-2xl text-slate-800">{(selectedItem.quantityKg ?? 0).toFixed(2)} kg</p>
                                </div>
                                <div title="Cette quantité est calculée pour obtenir la quantité utile demandée, en fonction de la qualité du meilleur lot disponible.">
                                    <label htmlFor="releasedQuantity" className="text-sm text-slate-600 flex items-center">Qté à Libérer (brute) <InfoIcon/></label>
                                    <input id="releasedQuantity" type="number" value={releasedQuantity} readOnly className={`mt-1 w-full p-2 font-bold text-2xl rounded-md border text-sky-600 border-transparent bg-transparent cursor-default`} />
                                </div>
                            </div><h3 className="font-semibold text-slate-700 mb-2">Lots Disponibles (priorisés par germination)</h3><div className="flex-grow overflow-y-auto -mx-6 px-6 text-sm"><table className="min-w-full">
                        <thead className="sticky top-0 bg-white z-10"><tr>
                            <th className="py-2 text-left font-semibold">Lot</th>
                            <th className="py-2 text-left font-semibold">Stock (kg)</th>
                            <th className="py-2 text-left font-semibold" title="Dernière Faculté Germinative Connue">Dernier Germ. (%)</th>
                            <th className="py-2 text-left font-semibold">Pureté (%)</th>
                            <th className="py-2 text-left font-semibold" title="Poids de 1000 Grains">P1000G (g)</th>
                            <th className="py-2 text-left font-semibold w-40">Qté à utiliser (kg)</th>
                        </tr></thead>
                        <tbody>{availableLotsForItem.map(lot => (<tr key={lot.id} className="border-t">
                            <td className="py-3 font-medium">{lot.lotId}</td>
                            <td className="py-3">{(lot.quantityKg ?? 0).toFixed(2)}</td>
                            <td className="py-3 font-semibold text-blue-600">{lot.quality?.germinationRate != null ? lot.quality.germinationRate.toFixed(1) : 'N/A'}</td>
                            <td className="py-3">{lot.quality?.purity != null ? lot.quality.purity.toFixed(1) : 'N/A'}</td>
                            <td className="py-3">{lot.quality?.thousandSeedWeight != null ? lot.quality.thousandSeedWeight.toFixed(1) : 'N/A'}</td>
                            <td className="py-3"><input type="number" value={quantitiesToUse[lot.id] || ''} onChange={e => handleQuantityChange(lot.id, e.target.valueAsNumber)} className="w-full px-2 py-1 border border-slate-300 rounded-md" max={lot.quantityKg} step="0.1"/></td>
                        </tr>))}</tbody>
                    </table>{availableLotsForItem.length === 0 && <p className="text-center text-red-500 py-8">Aucun lot disponible.</p>}</div>
                    <div className="mt-4 pt-4 border-t flex justify-between items-center"><div className="text-lg"><span className="font-semibold">Total Sélectionné: </span><span className={`font-bold ${isFulfilled ? 'text-emerald-600' : 'text-slate-700'}`}>{totalSelected.toFixed(2)} kg</span></div><button onClick={handleFulfillItem} disabled={!isFulfilled} className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-lg shadow-md hover:bg-emerald-700 disabled:bg-slate-400">Valider la Sortie</button></div></div>}
                    </Card></div>
                </div>
            ) : view === 'report' ? (
                <Card>
                    <div className="mb-4 space-y-2">
                        <h2 className="text-xl font-semibold text-slate-700">Tableau III : Etat des sorties des semences forestières</h2>
                        <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg border">
                           <div>
                             <label className="text-sm font-medium text-slate-600">Année de sortie :</label>
                             <select value={reportYear} onChange={e => setReportYear(Number(e.target.value))} className="ml-2 p-2 border border-slate-300 rounded-md">
                                 {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                             </select>
                           </div>
                           <div>
                             <label className="text-sm font-medium text-slate-600">Mois :</label>
                              <select value={reportMonth} onChange={e => setReportMonth(Number(e.target.value))} className="ml-2 p-2 border border-slate-300 rounded-md">
                                {Array.from({length: 12}, (_, i) => i + 1).map(m => (
                                  <option key={m} value={m}>
                                    {new Date(reportYear, m - 1).toLocaleString('fr-FR', { month: 'long' })}
                                  </option>
                                ))}
                            </select>
                           </div>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                         <table className="min-w-full border-collapse border border-slate-400">
                             <thead className="bg-slate-100 text-sm">
                                 <tr>
                                     <th rowSpan={2} className="p-2 border border-slate-300 font-semibold">Groupe d'espèce</th>
                                     <th rowSpan={2} className="p-2 border border-slate-300 font-semibold">Bénéficiaire</th>
                                     <th rowSpan={2} className="p-2 border border-slate-300 font-semibold">Espèce</th>
                                     <th colSpan={3} className="p-2 border border-slate-300 font-semibold">Semences sortantes</th>
                                 </tr>
                                 <tr>
                                     <th className="p-2 border border-slate-300 font-semibold">N° du lot</th>
                                     <th className="p-2 border border-slate-300 font-semibold">Date de sortie</th>
                                     <th className="p-2 border border-slate-300 font-semibold">Quantité (Kg)</th>
                                 </tr>
                             </thead>
                             <tbody>
                                 {reportData.finalStructure.length === 0 ? (
                                    <tr><td colSpan={6} className="text-center p-8 text-slate-500">Aucune sortie pour la période sélectionnée.</td></tr>
                                 ) : (
                                     <>
                                        {reportData.finalStructure.map(group => {
                                             // FIX: Explicitly type the accumulator to ensure groupRowsCount is a number.
                                             const groupRowsCount = group.beneficiaries.reduce((sum: number, b) => sum + b.distributions.length, 0) + group.beneficiaries.length;
                                             return (
                                                 <React.Fragment key={group.groupName}>
                                                     {group.beneficiaries.map((beneficiary, beneficiaryIndex) => (
                                                         <React.Fragment key={beneficiary.beneficiaryName}>
                                                             {beneficiary.distributions.map((dist, distIndex) => (
                                                                 <tr key={dist.id} className="hover:bg-slate-50 text-sm">
                                                                     {beneficiaryIndex === 0 && distIndex === 0 && (
                                                                         <td rowSpan={groupRowsCount} className="p-2 border border-slate-300 font-semibold align-top bg-slate-50">{group.groupName}</td>
                                                                     )}
                                                                     {distIndex === 0 && (
                                                                         <td rowSpan={beneficiary.distributions.length} className="p-2 border border-slate-300 align-top">{beneficiary.beneficiaryName}</td>
                                                                     )}
                                                                     <td className="p-2 border border-slate-300">{dist.speciesName}</td>
                                                                     <td className="p-2 border border-slate-300">{dist.lotId}</td>
                                                                     <td className="p-2 border border-slate-300">{new Date(dist.distributionDate).toLocaleDateString('fr-FR')}</td>
                                                                     <td className="p-2 border border-slate-300 text-right">{dist.quantityKg.toFixed(2)}</td>
                                                                 </tr>
                                                             ))}
                                                             <tr className="bg-yellow-200 font-bold text-sm">
                                                                 <td colSpan={5} className="p-2 border border-slate-300 text-right">Sous Total:</td>
                                                                 {/* FIX: Property 'toFixed' does not exist on type 'unknown'. By explicitly typing the `reduce` accumulator for `subtotal`, this value is now correctly inferred as a number. */}
                                                                 <td className="p-2 border border-slate-300 text-right">{beneficiary.subtotal.toFixed(2)}</td>
                                                             </tr>
                                                         </React.Fragment>
                                                     ))}
                                                     <tr className="bg-emerald-200 font-bold text-sm">
                                                         <td colSpan="5" className="p-2 border border-slate-300 text-right">Total {group.groupName}</td>
                                                         <td className="p-2 border border-slate-300 text-right">{group.groupTotal.toFixed(2)}</td>
                                                     </tr>
                                                 </React.Fragment>
                                             );
                                        })}
                                        <tr className="bg-sky-200 font-bold text-base">
                                            <td colSpan="5" className="p-2 border border-slate-300 text-right">Total Général</td>
                                            <td className="p-2 border border-slate-300 text-right">{reportData.grandTotal.toFixed(2)}</td>
                                        </tr>
                                     </>
                                 )}
                             </tbody>
                         </table>
                    </div>
                </Card>
            ) : (
                <Card>
                    <h2 className="text-xl font-semibold text-slate-700 mb-4">Historique Chronologique des Sorties</h2>
                    <Table columns={historyColumns} data={distributionHistory} />
                </Card>
            )}
        </div>
    );
};

const InfoIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-1 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);

export default StockExits;