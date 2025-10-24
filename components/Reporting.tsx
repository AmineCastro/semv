import React, { useState, useMemo } from 'react';
import type { MockData, Role, Species, Lot, QualityCheck, StockItem, Srs } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';

interface ReportingProps {
    data: MockData;
    currentUserRole: Role;
}

// Helper: Custom Tooltip for Charts
const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white p-2 border border-slate-200 rounded-md shadow-lg">
                <p className="font-bold text-slate-700">{label}</p>
                {payload.map((pld: any, index: number) => (
                    <p key={index} style={{ color: pld.fill }}>
                        {`${pld.name}: ${(pld.value ?? 0).toFixed(2)} kg`}
                    </p>
                ))}
            </div>
        );
    }
    return null;
};

// Component for the first report card
const ReceptionDistributionCard: React.FC<{ data: MockData }> = ({ data }) => {
    const [year, setYear] = useState(new Date().getFullYear());
    const availableYears = useMemo(() => {
        const years = new Set<number>();
        data.lots.forEach(l => years.add(l.harvestYear));
        data.distributions.forEach(d => years.add(new Date(d.distributionDate).getFullYear()));
        return Array.from(years).sort((a,b) => b-a);
    }, [data.lots, data.distributions]);

    const chartData = useMemo(() => {
        const receptions = data.lots
            .filter(l => l.harvestYear === year)
            .reduce((sum, lot) => {
                let quantity = 0;
                if (lot.prestataireId) { 
                    quantity = lot.quantityKg;
                } else if (lot.seedStandId) {
                    const species = data.species.find(s => s.id === lot.speciesId);
                    const yieldRatio = species?.rawMaterialYield || 0; 
                    quantity = lot.quantityKg * yieldRatio;
                }
                return sum + quantity;
            }, 0);

        const distributions = data.distributions
            .filter(d => new Date(d.distributionDate).getFullYear() === year)
            .reduce((sum, dist) => sum + dist.quantityKg, 0);

        return [{
            name: String(year),
            'Quantité Reçue (kg)': receptions,
            'Quantité Distribuée (kg)': distributions,
        }];
    }, [data.lots, data.distributions, data.species, year]);

    const coverage = chartData[0]['Quantité Reçue (kg)'] > 0 
        ? (chartData[0]['Quantité Distribuée (kg)'] / chartData[0]['Quantité Reçue (kg)']) * 100
        : 0;

    return (
        <Card>
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h2 className="text-xl font-semibold text-slate-700">Bilan Réceptions vs. Distributions</h2>
                    <p className="text-sm text-slate-500">Comparaison annuelle des semences entrantes et sortantes.</p>
                </div>
                <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="p-1 border border-slate-300 rounded-md text-sm">
                    {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
            </div>
            <div className="w-full h-80">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip content={<CustomTooltip />} />
                        <Legend />
                        <Bar dataKey="Quantité Reçue (kg)" fill="#10b981" />
                        <Bar dataKey="Quantité Distribuée (kg)" fill="#f43f5e" />
                    </BarChart>
                </ResponsiveContainer>
            </div>
             <p className="text-center text-sm text-slate-600 mt-2">
                Taux de distribution pour {year}: <span className="font-bold text-rose-600">{(coverage ?? 0).toFixed(1)}%</span>
            </p>
        </Card>
    );
};

// Component for Stock Synthesis Card
const StockSynthesisCard: React.FC<{ data: MockData }> = ({ data }) => {
    const tableData = useMemo(() => {
        const { species, stockItems, lots, qualityChecks } = data;
        const speciesMap = new Map<string, Species>(species.map(s => [s.id, s]));
        const lotMap = new Map<string, Lot>(lots.map(l => [l.id, l]));

        const stockBySpecies = stockItems.reduce((acc, item) => {
            acc[item.speciesId] = (acc[item.speciesId] || 0) + item.quantityKg;
            return acc;
        }, {} as Record<string, number>);

        return Object.keys(stockBySpecies).map(speciesId => {
            const lotsInStock = stockItems.filter(si => si.speciesId === speciesId).map(si => lotMap.get(si.lotId)).filter(Boolean) as Lot[];

            const latestQCsForLots = lotsInStock.map(lot => {
                return qualityChecks
                    .filter(qc => qc.lotId === lot.id)
                    .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
            }).filter(Boolean);
            
            const avgGermination = latestQCsForLots.length > 0
                ? latestQCsForLots.reduce((sum, qc) => sum + (qc!.germinationRate || 0), 0) / latestQCsForLots.length
                : null;
            
            const oldestLotDate = lotsInStock.length > 0 
                ? new Date(Math.min(...lotsInStock.map(l => new Date(l.harvestDate).getTime())))
                : null;
                
            const ageInDays = oldestLotDate ? Math.floor((new Date().getTime() - oldestLotDate.getTime()) / (1000 * 3600 * 24)) : null;

            return {
                id: speciesId,
                speciesName: speciesMap.get(speciesId)?.commonName || 'Inconnu',
                stock: stockBySpecies[speciesId],
                germination: avgGermination,
                age: ageInDays
            };
        }).sort((a,b) => b.stock - a.stock);
    }, [data]);

    type StockRow = (typeof tableData)[0];

    const columns: Column<StockRow>[] = [
        { Header: 'Espèce', accessor: 'speciesName'},
        { Header: 'Stock (kg)', accessor: 'stock', Cell: ({value}) => (typeof value === 'number' ? value.toFixed(2) : 'N/A')},
        { Header: 'Taux Germ. Moyen (%)', accessor: 'germination', Cell: ({value}) => (typeof value === 'number' ? value.toFixed(1) : 'N/A')},
        { Header: 'Âge Max Stock (jours)', accessor: 'age', Cell: ({value}) => (typeof value === 'number' ? value.toLocaleString() : 'N/A')}
    ];

    return (
        <Card className="md:col-span-2">
            <h2 className="text-xl font-semibold text-slate-700 mb-4">Synthèse du Stock par Espèce</h2>
            <p className="text-sm text-slate-500 mb-4">Vue d'ensemble du stock actuel, de sa qualité et de son âge.</p>
            <div className="max-h-96 overflow-y-auto">
                <Table columns={columns} data={tableData} />
            </div>
        </Card>
    );
};

// Component for the quality analysis
const QualityAnalysisCard: React.FC<{ data: MockData }> = ({ data }) => {
    const qualityData = useMemo(() => {
        const { species, lots, qualityChecks } = data;
        const lotToSpeciesMap = new Map<string, string>(lots.map(l => [l.id, l.speciesId]));
        const speciesMap = new Map<string, string>(species.map(s => [s.id, s.commonName]));

        const latestQCs = Object.values(qualityChecks.reduce((acc: Record<string, QualityCheck>, qc: QualityCheck) => {
            if (!acc[qc.lotId] || new Date(qc.date) > new Date(acc[qc.lotId].date)) {
                acc[qc.lotId] = qc;
            }
            return acc;
        }, {} as Record<string, QualityCheck>));

        const germinationBySpecies = latestQCs.reduce((acc, qc: QualityCheck) => {
            const speciesId = lotToSpeciesMap.get(qc.lotId);
            if (speciesId) {
                if (!acc[speciesId]) acc[speciesId] = { sum: 0, count: 0 };
                acc[speciesId].sum += qc.germinationRate || 0;
                acc[speciesId].count++;
            }
            return acc;
        }, {} as Record<string, { sum: number, count: number }>);
        
        return Object.entries(germinationBySpecies)
            .map(([speciesId, {sum, count}]) => ({
                name: speciesMap.get(speciesId) || 'Inconnu',
                'Taux de Germination Moyen': parseFloat((sum/count).toFixed(2)),
            }))
            .filter(d => d.name !== 'Inconnu')
            .sort((a, b) => b['Taux de Germination Moyen'] - a['Taux de Germination Moyen'])
            .slice(0, 10);
    }, [data]);

     return (
        <Card>
            <h2 className="text-xl font-semibold text-slate-700 mb-4">Analyse de la Qualité</h2>
            <p className="text-sm text-slate-500 mb-4">Taux de germination moyen basé sur les derniers contrôles de chaque lot.</p>
            <div className="w-full h-80">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={qualityData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" domain={[0, 100]} label={{ value: '%', position: 'insideRight', offset: -10 }}/>
                        <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(value: number) => `${value}%`} />
                        <Bar dataKey="Taux de Germination Moyen" fill="#8884d8">
                            {qualityData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry['Taux de Germination Moyen'] > 85 ? '#10b981' : entry['Taux de Germination Moyen'] > 70 ? '#f59e0b' : '#ef4444'} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}

// NEW COMPONENT: Pivot Table for Stock
interface StockPivotRow {
    id: string; 
    speciesName: string;
    harvestYear: number;
    lotId: string;
    lotQuality: string;
    srsName: string;
    germinationRate: string;
    currentStock: number;
}

const StockPivotTableCard: React.FC<{ data: MockData }> = ({ data }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterYear, setFilterYear] = useState('all');
    const [filterSrs, setFilterSrs] = useState('all');

    const { availableYears, availableSrs } = useMemo(() => {
        const years = [...new Set(data.lots.map((l: Lot) => l.harvestYear))].sort((a: number, b: number) => b - a);
        return { availableYears: years, availableSrs: data.srs };
    }, [data.lots, data.srs]);

    const getLotQuality = (germination?: number | null): string => {
        if (germination === null || germination === undefined) return 'Non testé';
        if (germination > 85) return 'Bonne';
        if (germination >= 70) return 'Moyenne';
        return 'Faible';
    };

    const tableData = useMemo(() => {
        const { stockItems, lots, species, srs, qualityChecks } = data;
        const speciesMap = new Map(species.map(s => [s.id, s.commonName]));
        const srsMap = new Map(srs.map(s => [s.id, s.name]));
        const lotMap = new Map<string, Lot>(lots.map(l => [l.id, l]));
        
        const qcMap = new Map<string, QualityCheck>();
        qualityChecks.forEach(qc => {
            if (!qcMap.has(qc.lotId) || new Date(qc.date) > new Date(qcMap.get(qc.lotId)!.date)) {
                qcMap.set(qc.lotId, qc);
            }
        });

        const rows: StockPivotRow[] = stockItems
            .map(item => {
                const lot = lotMap.get(item.lotId);
                if (!lot) return null;

                const speciesName = speciesMap.get(item.speciesId) || 'Inconnu';
                const srsName = srsMap.get(item.srsId) || 'Inconnu';
                const latestQc = qcMap.get(item.lotId);
                const germination = latestQc?.germinationRate;

                return {
                    id: item.id,
                    speciesName,
                    harvestYear: lot.harvestYear,
                    lotId: lot.id,
                    lotQuality: getLotQuality(germination),
                    srsName,
                    germinationRate: germination ? `${germination.toFixed(1)}%` : 'N/A',
                    currentStock: item.quantityKg,
                };
            })
            .filter((row): row is StockPivotRow => row !== null)
            .filter(row => {
                const searchTermLower = searchTerm.toLowerCase();
                const matchesSearch = !searchTerm || row.speciesName.toLowerCase().includes(searchTermLower) || row.lotId.toLowerCase().includes(searchTermLower);
                const matchesYear = filterYear === 'all' || row.harvestYear === Number(filterYear);
                const srsObject = data.srs.find(s => s.name === row.srsName);
                const matchesSrs = filterSrs === 'all' || (srsObject && srsObject.id === filterSrs);
                return matchesSearch && matchesYear && matchesSrs;
            });
        
        return rows;
    }, [data, searchTerm, filterYear, filterSrs]);

    const exportToCsv = () => {
        const headers = ['Espèce', 'Année de récolte', 'N° du lot', 'Qualité du lot (*)', 'SRS', 'Faculté germinative', 'Stock Actuel (Kg)'];
        const dataToExport = tableData.map(row => [
            row.speciesName,
            row.harvestYear,
            `'${row.lotId}`, // Prepend with ' to prevent Excel from interpreting it as a number
            row.lotQuality,
            row.srsName,
            row.germinationRate,
            (row.currentStock ?? 0).toFixed(2)
        ]);

        const csvContent = "data:text/csv;charset=utf-8," 
            + [headers.join(';'), ...dataToExport.map(e => e.join(';'))].join('\n');
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "rapport_stock_tdc.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const columns: Column<StockPivotRow>[] = [
        { Header: 'Espèce', accessor: 'speciesName'},
        { Header: 'Année de récolte', accessor: 'harvestYear'},
        { Header: 'N° du lot', accessor: 'lotId'},
        { Header: 'Qualité du lot (*)', accessor: 'lotQuality'},
        { Header: 'SRS', accessor: 'srsName'},
        { Header: 'Faculté germinative', accessor: 'germinationRate'},
        { Header: 'Stock Actuel (Kg)', accessor: 'currentStock', Cell: ({value}) => (typeof value === 'number' ? value.toFixed(2) : 'N/A')},
    ];

    return (
        <Card className="md:col-span-2">
            <h2 className="text-xl font-semibold text-slate-700 mb-4">TDC - État Détaillé des Stocks</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 p-4 bg-slate-50 rounded-lg">
                <input type="text" placeholder="Rechercher Espèce/Lot..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="input-field"/>
                <select value={filterYear} onChange={e => setFilterYear(e.target.value)} className="input-field">
                    <option value="all">Toutes les années</option>
                    {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <select value={filterSrs} onChange={e => setFilterSrs(e.target.value)} className="input-field">
                     <option value="all">Tous les SRS</option>
                    {availableSrs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                 <button onClick={exportToCsv} className="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-md hover:bg-emerald-700 transition-colors shadow flex items-center justify-center">
                    <FileExcelIcon className="mr-2" /> Exporter CSV
                </button>
            </div>
            <p className="text-xs text-slate-500 mb-4 italic">(*) Qualité basée sur le dernier test de germination: Bonne (&gt;85%), Moyenne (70-85%), Faible (&lt;70%).</p>
            <Table columns={columns} data={tableData} />
        </Card>
    );
};

const FileExcelIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${className}`} viewBox="0 0 20 20" fill="currentColor">
        <path d="M2 3a1 1 0 011-1h14a1 1 0 011 1v14a1 1 0 01-1-1H3a1 1 0 01-1-1V3zm3 4a.5.5 0 000 1h10a.5.5 0 000-1H5zM5 11a.5.5 0 000 1h4a.5.5 0 000-1H5zm6 0a.5.5 0 000 1h4a.5.5 0 000-1h-4z" />
    </svg>
);


const Reporting: React.FC<ReportingProps> = ({ data, currentUserRole }) => {
    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Rapports & Analyses</h1>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <ReceptionDistributionCard data={data} />
                <QualityAnalysisCard data={data} />
            </div>
            
            <StockSynthesisCard data={data} />
            
            {currentUserRole === 'Central SSP' && <StockPivotTableCard data={data} />}

        </div>
    );
};

export default Reporting;