import React, { useMemo, useState } from 'react';
// FIX: Imported Lot type for explicit map typing.
import type { MockData, Role, Lot } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';

interface StockMovementsProps {
    data: MockData;
    currentUserRole: Role;
}

interface MovementRow {
    id: string; // speciesId
    speciesName: string;
    initialStock: number;
    entries: number;
    exits: number;
    currentStock: number;
}

const StockMovements: React.FC<StockMovementsProps> = ({ data, currentUserRole }) => {
    const { species, stockItems, distributions, lots } = data;
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const movementData = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s.commonName]));
        const movementMap = new Map<string, MovementRow>();

        species.forEach(s => {
            movementMap.set(s.id, {
                id: s.id,
                speciesName: s.commonName,
                initialStock: 0,
                entries: 0,
                exits: 0,
                currentStock: 0,
            });
        });

        const start = startDate ? new Date(startDate) : null;
        if (start) start.setHours(0, 0, 0, 0);

        const end = endDate ? new Date(endDate) : null;
        if (end) end.setHours(23, 59, 59, 999);

        // If no dates, do the simple "all time" calculation
        if (!start && !end) {
            // Calculate current stock from all 'Disponible' stock items
            stockItems.forEach(item => {
                if (item.status === 'Disponible') {
                    const row = movementMap.get(item.speciesId);
                    if (row) {
                        row.currentStock += Number(item.quantityKg || 0);
                    }
                }
            });
            
            // Calculate total exits from distributions
            distributions.forEach(dist => {
                const stockItem = stockItems.find(si => si.id === dist.stockItemId);
                if (stockItem) {
                    const row = movementMap.get(stockItem.speciesId);
                    if (row) {
                        row.exits += Number(dist.quantityKg || 0);
                    }
                }
            });

            // The total entered quantity is the sum of what's currently available plus everything that has been distributed.
            movementMap.forEach(row => {
                row.entries = row.currentStock + row.exits;
                row.initialStock = 0; // For "all time", initial stock is 0.
            });
        } else {
            // With date filter: reconstruct initial quantities to calculate flow
            const distributedQtyMap = distributions.reduce((acc, dist) => {
                acc[dist.stockItemId] = (acc[dist.stockItemId] || 0) + dist.quantityKg;
                return acc;
            }, {} as Record<string, number>);

            const allEntries = stockItems.map(si => ({ 
                speciesId: si.speciesId, 
                date: new Date(si.entryDate), 
                quantity: si.quantityKg + (distributedQtyMap[si.id] || 0) 
            }));
            
            const allExits = distributions.map(dist => {
                const stockItem = stockItems.find(si => si.id === dist.stockItemId);
                return { 
                    speciesId: stockItem?.speciesId, 
                    date: new Date(dist.distributionDate), 
                    quantity: dist.quantityKg 
                };
            }).filter((e): e is { speciesId: string; date: Date; quantity: number } => !!e.speciesId);

            movementMap.forEach(row => {
                // Initial Stock
                const entriesBefore = allEntries.filter(e => e.speciesId === row.id && (!start || e.date < start)).reduce((sum, e) => sum + e.quantity, 0);
                const exitsBefore = allExits.filter(e => e.speciesId === row.id && (!start || e.date < start)).reduce((sum, e) => sum + e.quantity, 0);
                row.initialStock = entriesBefore - exitsBefore;

                // Entries in period
                row.entries = allEntries.filter(e => e.speciesId === row.id && (!start || e.date >= start) && (!end || e.date <= end)).reduce((sum, e) => sum + e.quantity, 0);

                // Exits in period
                row.exits = allExits.filter(e => e.speciesId === row.id && (!start || e.date >= start) && (!end || e.date <= end)).reduce((sum, e) => sum + e.quantity, 0);

                // Current stock
                row.currentStock = row.initialStock + row.entries - row.exits;
            });
        }

        return Array.from(movementMap.values()).filter(
            row => row.initialStock !== 0 || row.entries !== 0 || row.exits !== 0 || row.currentStock !== 0
        ).sort((a, b) => a.speciesName.localeCompare(b.speciesName));

    }, [species, stockItems, distributions, startDate, endDate]);

    const columns: Column<MovementRow>[] = [
        { Header: 'Espèce', accessor: 'speciesName' },
        { Header: 'Stock Initial (Kg)', accessor: (row) => row.initialStock.toFixed(2) },
        { Header: 'Semences Entrantes (Kg)', accessor: (row) => row.entries.toFixed(2) },
        { Header: 'Semences Sortantes (Kg)', accessor: (row) => row.exits.toFixed(2) },
        { Header: 'Stock Courant (Kg)', accessor: (row) => row.currentStock.toFixed(2) },
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Mouvements de Stock</h1>
            <Card>
                <div className="flex justify-start items-end gap-4 mb-4">
                    <div>
                        <label htmlFor="startDate" className="block text-sm font-medium text-slate-700">De</label>
                        <input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                    </div>
                    <div>
                        <label htmlFor="endDate" className="block text-sm font-medium text-slate-700">À</label>
                        <input
                            id="endDate"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                    </div>
                </div>
                <Table columns={columns} data={movementData} />
            </Card>
        </div>
    );
};

export default StockMovements;