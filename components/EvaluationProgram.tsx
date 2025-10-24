



import React, { useState, useMemo, useCallback } from 'react';
import type { MockData, EvaluationProgram, Srs, Species, Role, SeedStand, FructificationEvaluation, TreeEvaluation, NotificationType } from '../types';
import Card from './shared/Card';
import Table from './shared/Table';
import type { Column } from './shared/Table';
import Modal from './shared/Modal';
// FIX: Import apiService functions and supabase client for data mutations.
// FIX: Imported `addItems` function from apiService.
import { addItem, addItems, updateItem, deleteItem, deleteItems } from '../services/apiService';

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

interface EvaluationProgramProps {
    data: MockData;
    // FIX: Changed setData to reloadData to refetch data from the server after mutations.
    reloadData: () => Promise<void>;
    currentUserRole: Role;
    // FIX: Added showNotification for user feedback.
    showNotification: (notification: NotificationType) => void;
}

const srsIdMap: { [key: string]: string } = {
    'SRS Azrou': 'srs-01',
    'SRS Sidi Amira': 'srs-02',
    'SRS Chefchaouen': 'srs-03',
    'SRS Marrakech': 'srs-04',
};

// --- Fructification Evaluation specific components & constants (merged) ---
const fructificationOptions = [
    { value: 1, label: 'Nulle (1)' }, { value: 2, label: 'Très faible (2)' },
    { value: 3, label: 'Faible (3)' }, { value: 4, label: 'Moyenne (4)' },
    { value: 5, label: 'Abondante (5)' },
];
const fruitsOnGroundOptions = [
    { value: 1, label: 'Nulle (1)' }, { value: 2, label: 'Très faible (2)' },
    { value: 3, label: 'Faible (3)' }, { value: 4, label: 'Moyenne (4)' },
    { value: 5, label: 'Elevée (5)' },
];

const RadioButtonGroup: React.FC<{
    options: string[]; name: string; selected: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}> = ({ options, name, selected, onChange }) => (
    <div className="flex flex-wrap gap-2">
        {options.map(option => (
            <label key={option} className={`px-3 py-1.5 text-sm rounded-md cursor-pointer transition-colors ${selected === option ? 'bg-rose-600 text-white shadow' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                <input type="radio" name={name} value={option} checked={selected === option} onChange={onChange} className="sr-only" />
                {option}
            </label>
        ))}
    </div>
);
// --- End of merged components ---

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

const EvaluationProgram: React.FC<EvaluationProgramProps> = ({ data, reloadData, currentUserRole, showNotification }) => {
    const { evaluationPrograms: allPrograms, srs, species, seedStands, fructificationEvaluations: allEvaluations } = data;
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState<Partial<EvaluationProgram> | null>(null);
    const [selectedGenus, setSelectedGenus] = useState<string>('');
    const [selectedDranef, setSelectedDranef] = useState('');
    
    // State for managing evaluation forms
    const [viewingEvalsFor, setViewingEvalsFor] = useState<EvaluationProgram | null>(null);
    const [editingEval, setEditingEval] = useState<Partial<FructificationEvaluation> | null>(null);
    const [evalFormSelectedGenus, setEvalFormSelectedGenus] = useState('');


    const { speciesMap, srsMap, genera, speciesByGenus, seedStandMap, fructificationDegreeMap } = useMemo(() => {
        const speciesMap = new Map(species.map(s => [s.id, s]));
        const srsMap = new Map(srs.map(s => [s.id, s]));
        const seedStandMap = new Map(seedStands.map(ss => [ss.id, ss]));
        const genera = [...new Set(species.map(s => s.genus))].sort();
        const speciesByGenus = new Map<string, Species[]>();
        species.forEach(s => {
            const list = speciesByGenus.get(s.genus) || [];
            list.push(s);
            speciesByGenus.set(s.genus, list);
        });
        const fructificationDegreeMap = Object.fromEntries(fructificationOptions.map(opt => [opt.value, opt.label]));
        return { speciesMap, srsMap, genera, speciesByGenus, seedStandMap, fructificationDegreeMap };
    }, [species, srs, seedStands]);

    const visiblePrograms = useMemo(() => {
        if (currentUserRole === 'Central SSP') {
            return allPrograms;
        }
        const srsId = srsIdMap[currentUserRole!];
        return allPrograms.filter(item => item.srsId === srsId);
    }, [allPrograms, currentUserRole]);

    const filteredPrograms = useMemo(() => {
        return visiblePrograms.filter(program => {
            const species = speciesMap.get(program.speciesId);
            const srs = srsMap.get(program.srsId);
            const seedStand = program.seedStandId ? seedStandMap.get(program.seedStandId) : null;
            const searchTermLower = searchTerm.toLowerCase();

            const matchesSearch = (
                (program.id || '').toLowerCase().includes(searchTermLower) ||
                (species && (species.commonName || '').toLowerCase().includes(searchTermLower)) ||
                (srs && (srs.name || '').toLowerCase().includes(searchTermLower)) ||
                (seedStand && (seedStand.name || '').toLowerCase().includes(searchTermLower)) ||
                (program.province || '').toLowerCase().includes(searchTermLower) ||
                (program.status || '').toLowerCase().includes(searchTermLower)
            );

            const target = new Date(program.programmedDate);
            const start = startDate ? new Date(startDate) : null;
            const end = endDate ? new Date(endDate) : null;
            if(start) start.setHours(0,0,0,0);
            if(end) end.setHours(23, 59, 59, 999);

            const matchesDate = (!start || target >= start) && (!end || target <= end);

            return matchesSearch && matchesDate;
        });
    }, [visiblePrograms, searchTerm, startDate, endDate, speciesMap, srsMap, seedStandMap]);

    // --- Program Modal Handlers ---
    const handleOpenModal = (program: EvaluationProgram | null = null) => {
        if(program) {
            const species = speciesMap.get(program.speciesId);
            const srs = srsMap.get(program.srsId);
            setSelectedGenus(species?.genus || '');
            setSelectedDranef(srs?.dranef || '');
            setCurrentItem({ ...program });
        } else {
            const newItem: Partial<EvaluationProgram> = { status: 'Planifié' };
            setSelectedGenus('');
            setSelectedDranef('');
            
            if (currentUserRole && currentUserRole !== 'Central SSP') {
                const srsForRole = srs.find(s => s.name === currentUserRole);
                if (srsForRole) {
                    newItem.srsId = srsForRole.id;
                    newItem.province = srsForRole.province;
                    setSelectedDranef(srsForRole.dranef);
                }
            }
            setCurrentItem(newItem);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setCurrentItem(null);
        setSelectedGenus('');
        setSelectedDranef('');
    };

    const handleSave = async () => {
        if (!currentItem) return;

        const requiredFields: (keyof EvaluationProgram)[] = ['speciesId', 'srsId', 'province', 'programmedDate', 'seedStandId'];
        const fieldLabels: Record<string, string> = {
            speciesId: 'Espèce',
            srsId: 'SRS',
            province: 'Province',
            programmedDate: 'Date Programmée',
            seedStandId: 'Peuplement Semencier',
        };

        for (const field of requiredFields) {
            if (!currentItem[field as keyof typeof currentItem]) {
                showNotification({ type: 'error', message: `Veuillez remplir le champ obligatoire : ${fieldLabels[field]}.` });
                return;
            }
        }
        
        try {
            if (currentItem.id) {
                const { id, ...updates } = currentItem;
                await updateItem('evaluationPrograms', id, toSnakeCase(updates));
                showNotification({ type: 'success', message: 'Programme mis à jour.' });
            } else {
                const newProgram = {
                    ...currentItem,
                    id: `PE-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
                } as Omit<EvaluationProgram, 'id'>;
                await addItem('evaluationPrograms', toSnakeCase(newProgram));
                showNotification({ type: 'success', message: 'Programme ajouté.' });
            }
            await reloadData();
            handleCloseModal();
        } catch (error) {
            console.error("Failed to save program", error);
            showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde.' });
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer ce programme ? Cela supprimera également toutes les fiches d'évaluation associées.")) {
            try {
                const evalsToDelete = allEvaluations.filter(e => e.programId === id).map(e => e.id);
                if (evalsToDelete.length > 0) {
                    await deleteItems('fructificationEvaluations', evalsToDelete);
                }
                await deleteItem('evaluationPrograms', id);
                showNotification({ type: 'info', message: 'Programme et fiches associées supprimés.' });
                await reloadData();
            } catch (error) {
                console.error("Failed to delete program", error);
                showNotification({ type: 'error', message: 'Erreur lors de la suppression.' });
            }
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setCurrentItem(prev => {
            if (!prev) return null;
            let updated = { ...prev, [name]: value };

            if (name === 'srsId' && value) {
                const selectedSrs = srs.find(s => s.id === value);
                if (selectedSrs) {
                    updated.province = selectedSrs.province;
                    if (selectedSrs.dranef !== selectedDranef) {
                        setSelectedDranef(selectedSrs.dranef);
                        updated.seedStandId = ''; 
                    }
                }
            }

            if (name === 'speciesId') {
                updated.seedStandId = '';
            }
            return updated;
        });
    };
    
    const handleGenusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedGenus(e.target.value);
        setCurrentItem(prev => prev ? { ...prev, speciesId: '', seedStandId: '' } : null);
    };

    const handleDranefChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newDranef = e.target.value;
        setSelectedDranef(newDranef);
        setCurrentItem(prev => prev ? { ...prev, seedStandId: '', srsId: '', province: '' } : null);
    }
    
    const availableSeedStands = useMemo(() => {
        if (!currentItem?.speciesId || !selectedDranef) return [];
        return seedStands.filter(ss => ss.speciesId === currentItem.speciesId && ss.dranef === selectedDranef);
    }, [seedStands, currentItem?.speciesId, selectedDranef]);

    // --- Evaluation Form Handlers (merged logic) ---
    const handleViewEvals = (program: EvaluationProgram) => {
        setViewingEvalsFor(program);
    };

    const handleCloseEvalsModal = () => {
        setViewingEvalsFor(null);
    };
    
    const handleEditEval = (evaluation: FructificationEvaluation) => {
        const species = speciesMap.get(evaluation.speciesId);
        setEvalFormSelectedGenus(species?.genus || '');
        setEditingEval({ ...evaluation });
    };

    const handleAddEval = () => {
        if (!viewingEvalsFor) return;
        setEvalFormSelectedGenus('');
        setEditingEval({ 
            programId: viewingEvalsFor.id, 
            treeEvaluations: [],
            srsId: viewingEvalsFor.srsId,
            speciesId: viewingEvalsFor.speciesId,
        });
    };

    const handleCloseEvalForm = () => {
        setEditingEval(null);
        setEvalFormSelectedGenus('');
    };

    const handleSaveEvaluation = async () => {
        if (!editingEval || !editingEval.programId) return;
        try {
            if (editingEval.id) { // Update
                const { id, ...updates } = editingEval;
                await updateItem('fructificationEvaluations', id, toSnakeCase(updates));
                showNotification({ type: 'success', message: 'Fiche mise à jour.' });
            } else { // Create
                const newEvalData = { 
                    ...editingEval,
                    id: `FE-${Date.now()}-${Math.random().toString(16).slice(2)}`,
                    evaluationDate: editingEval.evaluationDate || new Date().toISOString().split('T')[0] 
                };
                await addItem('fructificationEvaluations', toSnakeCase(newEvalData));
                showNotification({ type: 'success', message: 'Fiche ajoutée.' });
            }
            await reloadData();
            handleCloseEvalForm();
        } catch(error) {
            console.error("Failed to save evaluation", error);
            showNotification({ type: 'error', message: 'Erreur lors de la sauvegarde de la fiche.' });
        }
    };

    const handleDeleteEvaluation = async (id: string) => {
         if (window.confirm("Êtes-vous sûr de vouloir supprimer cette fiche d'évaluation ?")) {
            try {
                await deleteItem('fructificationEvaluations', id);
                showNotification({ type: 'info', message: 'Fiche supprimée.' });
                await reloadData();
            } catch(error) {
                console.error("Failed to delete evaluation", error);
                showNotification({ type: 'error', message: 'Erreur lors de la suppression de la fiche.' });
            }
        }
    };
    
    const handleEvalInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setEditingEval(prev => prev ? { ...prev, [name]: value } : null);
    };
    
    const handleEvalGenusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setEvalFormSelectedGenus(e.target.value);
        setEditingEval(prev => prev ? { ...prev, speciesId: '' } : null);
    };

    const handleTreeDataChange = useCallback((index: number, field: keyof TreeEvaluation, value: any) => {
        if (!editingEval || !editingEval.treeEvaluations) return;
        const updatedTrees = [...editingEval.treeEvaluations];
        const tree = { ...updatedTrees[index], [field]: value };
        const { fruitsOnSampledBranches = 0, sampledBranches = 0, totalFructiferousBranches = 0 } = tree;
        tree.totalFruitsOnTree = sampledBranches > 0 ? Math.round((fruitsOnSampledBranches / sampledBranches) * totalFructiferousBranches) : 0;
        updatedTrees[index] = tree;
        setEditingEval({ ...editingEval, treeEvaluations: updatedTrees });
    }, [editingEval]);

    const addTreeRow = () => {
        if (!editingEval) return;
        const newTree: TreeEvaluation = { id: `tree-${Date.now()}`, fruitsOnGround: 1, fructificationIndex: 1 };
        const treeEvaluations = [...(editingEval.treeEvaluations || []), newTree];
        setEditingEval({ ...editingEval, treeEvaluations });
    };

    const removeTreeRow = (id: string) => {
        if (!editingEval || !editingEval.treeEvaluations) return;
        const treeEvaluations = editingEval.treeEvaluations.filter(t => t.id !== id);
        setEditingEval({ ...editingEval, treeEvaluations });
    };


    // --- Columns definitions ---
    const programColumns: Column<EvaluationProgram>[] = [
        { Header: 'ID Programme', accessor: 'id' },
        { Header: 'Espèce', accessor: (row) => speciesMap.get(row.speciesId)?.commonName || 'N/A' },
        { Header: 'Peuplement', accessor: (row) => row.seedStandId ? seedStandMap.get(row.seedStandId)?.name : 'N/A' },
        { Header: 'SRS', accessor: (row) => srsMap.get(row.srsId)?.name || 'N/A' },
        { Header: 'Date Programmée', accessor: 'programmedDate' },
        { Header: 'Date Réelle', accessor: 'realDate', Cell: ({ value }) => value || 'N/A' },
        { 
            Header: 'Statut', 
            accessor: 'status',
            Cell: ({ row, value }) => {
                const today = new Date(); today.setHours(0,0,0,0);
                const isLate = !row.realDate && new Date(row.programmedDate) < today && row.status !== 'Terminé';
                const statusColor = { 'Planifié': isLate ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800', 'En Cours': 'bg-yellow-100 text-yellow-800', 'Terminé': 'bg-rose-100 text-rose-800' }[value] || 'bg-slate-100 text-slate-800';
                return <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColor}`}>{isLate ? 'En Retard' : value}</span>;
            }
        },
        {
            Header: 'Actions',
            accessor: 'id',
            Cell: ({ row }) => (
                <div className="flex space-x-2">
                    <button onClick={() => handleOpenModal(row)} className="text-blue-600 hover:text-blue-900" title="Modifier Programme"><PencilIcon /></button>
                    <button onClick={() => handleViewEvals(row)} className="text-emerald-600 hover:text-emerald-900" title="Gérer les Fiches d'Évaluation"><FicheIcon /></button>
                    <button onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-900" title="Supprimer Programme"><TrashIcon /></button>
                </div>
            )
        }
    ];

    const evalColumns: Column<FructificationEvaluation>[] = [
        { Header: 'Date', accessor: 'evaluationDate'},
        { Header: 'Peuplement', accessor: 'standName' },
        { Header: 'Fructification', accessor: (row) => row.overallFructification ? fructificationDegreeMap[row.overallFructification] : 'N/A' },
        { Header: 'Actions', accessor: 'id', Cell: ({row}) => (
            <div className="flex space-x-2">
                <button onClick={() => handleEditEval(row)} className="text-blue-600 hover:text-blue-900" title="Modifier"><PencilIcon /></button>
                <button onClick={() => handleDeleteEvaluation(row.id)} className="text-red-600 hover:text-red-900" title="Supprimer"><TrashIcon /></button>
            </div>
        )}
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Programme d'Évaluation de Fructification</h1>
            <Card>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 items-end">
                    <div className="md:col-span-2">
                        <label htmlFor="search" className="sr-only">Rechercher</label>
                        <input id="search" type="text" placeholder="Rechercher par ID, espèce, SRS..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500" />
                    </div>
                     <div className="grid grid-cols-2 gap-2">
                        <div>
                             <label htmlFor="startDate" className="block text-sm font-medium text-slate-700">De (Date Prog.)</label>
                             <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500" />
                        </div>
                        <div>
                            <label htmlFor="endDate" className="block text-sm font-medium text-slate-700">À (Date Prog.)</label>
                            <input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-500" />
                        </div>
                    </div>
                    <button onClick={() => handleOpenModal()} className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700 transition-colors shadow focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2">
                        Ajouter un Programme
                    </button>
                </div>
                <Table columns={programColumns} data={filteredPrograms} />
            </Card>

            {/* Program Edit Modal */}
            {isModalOpen && currentItem && (
                <Modal isOpen={isModalOpen} onClose={handleCloseModal} title={currentItem.id ? 'Modifier le Programme' : 'Nouveau Programme'}>
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700">DRANEF</label>
                                <select value={selectedDranef} onChange={handleDranefChange} className="mt-1 block w-full input-field disabled:bg-slate-100" disabled={currentUserRole !== 'Central SSP'}>
                                    <option value="">Sélectionner une DRANEF</option>
                                    {DRANEFS.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700">Genre</label>
                                <select value={selectedGenus} onChange={handleGenusChange} className="mt-1 block w-full input-field">
                                    <option value="">Sélectionner un genre</option>
                                    {genera.map(g => <option key={g} value={g}>{g}</option>)}
                                </select>
                            </div>
                        </div>
                        <div><label htmlFor="speciesId" className="block text-sm font-medium text-slate-700">Espèce</label><select name="speciesId" value={currentItem.speciesId || ''} onChange={handleInputChange} disabled={!selectedGenus} className="mt-1 block w-full input-field disabled:bg-slate-50"><option value="">Sélectionner une espèce</option>{selectedGenus && speciesByGenus.get(selectedGenus)?.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}</select></div>
                        <div><label className="block text-sm font-medium text-slate-700">Peuplement Semencier</label><select name="seedStandId" value={currentItem.seedStandId || ''} onChange={handleInputChange} disabled={!currentItem.speciesId || !selectedDranef} className="mt-1 block w-full input-field disabled:bg-slate-50"><option value="">Sélectionner un peuplement</option>{availableSeedStands.map(s => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}</select></div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="srsId" className="block text-sm font-medium text-slate-700">SRS</label>
                                <select name="srsId" value={currentItem.srsId || ''} onChange={handleInputChange} className="mt-1 block w-full input-field disabled:bg-slate-100" disabled={currentUserRole !== 'Central SSP' || !selectedDranef}>
                                    <option value="">Sélectionner un SRS</option>
                                    {srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).filter(s => !selectedDranef || s.dranef === selectedDranef).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="province" className="block text-sm font-medium text-slate-700">Province</label>
                                <input type="text" name="province" value={currentItem.province || ''} className="mt-1 block w-full input-field bg-slate-100" readOnly />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div><label htmlFor="programmedDate" className="block text-sm font-medium text-slate-700">Date Programmée</label><input type="date" name="programmedDate" value={currentItem.programmedDate || ''} onChange={handleInputChange} className="mt-1 block w-full input-field"/></div>
                            <div><label htmlFor="realDate" className="block text-sm font-medium text-slate-700">Date Réelle</label><input type="date" name="realDate" value={currentItem.realDate || ''} onChange={handleInputChange} className="mt-1 block w-full input-field"/></div>
                        </div>
                        <div><label htmlFor="status" className="block text-sm font-medium text-slate-700">Statut</label><select name="status" value={currentItem.status} onChange={handleInputChange} className="mt-1 block w-full input-field"><option>Planifié</option><option>En Cours</option><option>Terminé</option></select></div>
                        <div className="flex justify-end space-x-3 pt-4"><button onClick={handleCloseModal} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300">Annuler</button><button onClick={handleSave} className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700">Sauvegarder</button></div>
                    </div>
                </Modal>
            )}

            {/* Evaluation List Modal */}
            {viewingEvalsFor && (
                <Modal isOpen={!!viewingEvalsFor} onClose={handleCloseEvalsModal} title={`Fiches d'Évaluation - Programme ${viewingEvalsFor.id}`}>
                    <div className="flex justify-between items-center mb-4">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-800">Liste des fiches</h3>
                            <p className="text-sm text-slate-500">Espèce: {speciesMap.get(viewingEvalsFor.speciesId)?.commonName}</p>
                        </div>
                        <button onClick={handleAddEval} className="px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700">Ajouter une Fiche</button>
                    </div>
                    <Table columns={evalColumns} data={allEvaluations.filter(e => e.programId === viewingEvalsFor.id)} />
                </Modal>
            )}

            {/* Evaluation Edit/Add Form Modal */}
            {editingEval && (
                <Modal isOpen={!!editingEval} onClose={handleCloseEvalForm} title={editingEval.id ? "Modifier la Fiche d'Évaluation" : "Nouvelle Fiche d'Évaluation"}>
                     <div className="space-y-4 text-sm">
                        <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold text-slate-700">Informations Générales</legend>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div><label className="block text-slate-600">Date</label><input type="date" name="evaluationDate" value={editingEval.evaluationDate || ''} onChange={handleEvalInputChange} className="mt-1 w-full input-field"/></div>
                                <div className="lg:col-span-2"><label className="block text-slate-600">Nom du peuplement</label><input type="text" name="standName" value={editingEval.standName || ''} onChange={handleEvalInputChange} className="mt-1 w-full input-field"/></div>
                                <div><label className="block text-slate-600">SRS</label><select name="srsId" value={editingEval.srsId || ''} onChange={handleEvalInputChange} className="mt-1 w-full input-field"><option value="">Sélectionner</option>{srs.filter(s => ['SRS Azrou', 'SRS Chefchaouen', 'SRS Sidi Amira', 'SRS Marrakech'].includes(s.name)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                                <div className="lg:col-span-4"><label className="block text-slate-600">Participants</label><input type="text" name="participants" value={editingEval.participants || ''} onChange={handleEvalInputChange} className="mt-1 w-full input-field"/></div>
                            </div>
                        </fieldset>
                        <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold text-slate-700">Renseignements sur le peuplement</legend>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
                                <div><label className="block text-slate-600 mb-1">Genre</label><select value={evalFormSelectedGenus} onChange={handleEvalGenusChange} className="w-full input-field"><option value="">Sélectionner</option>{genera.map(g => <option key={g} value={g}>{g}</option>)}</select></div>
                                <div><label className="block text-slate-600 mb-1">Espèce</label><select name="speciesId" value={editingEval.speciesId || ''} disabled={!evalFormSelectedGenus} onChange={handleEvalInputChange} className="w-full input-field disabled:bg-slate-50"><option value="">Sélectionner</option>{evalFormSelectedGenus && speciesByGenus.get(evalFormSelectedGenus)?.map(s => <option key={s.id} value={s.id}>{s.commonName}</option>)}</select></div>
                                <div><label className="block text-slate-600">Age</label><input type="number" name="age" value={editingEval.age || ''} onChange={handleEvalInputChange} className="mt-1 w-full input-field"/></div>
                                <div><label className="block text-slate-600">Densité (par ha)</label><input type="number" name="density" value={editingEval.density || ''} onChange={handleEvalInputChange} className="mt-1 w-full input-field"/></div>
                                <div className="lg:col-span-2"><label className="block text-slate-600 mb-2">État sanitaire</label><input type="text" name="healthStatus" value={editingEval.healthStatus || ''} onChange={handleEvalInputChange} className="w-full input-field"/></div>
                                <div className="lg:col-span-2"><label className="block text-slate-600 mb-2">Taux de régénération</label><RadioButtonGroup options={['Faible', 'Moyen', 'Elevée']} name="regenerationRate" selected={editingEval.regenerationRate || ''} onChange={(e) => setEditingEval(p => p ? {...p, regenerationRate: e.target.value as any} : null)}/></div>
                            </div>
                        </fieldset>
                        <fieldset className="p-4 border rounded-md"><legend className="px-2 font-semibold text-slate-700">Évaluation par arbre</legend>
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-xs">
                                    <thead className="text-left text-slate-600"><tr><th className="p-2">N°</th><th className="p-2">Circonf. (cm)</th><th className="p-2">Hauteur (m)</th><th className="p-2" title="Nombre total de branches fructifères">Nb. branches fruct.</th><th className="p-2" title="Nombre de branches échantillonnées">Nb. branches éch.</th><th className="p-2" title="Nombre de fruits sur les branches échantillonnées">Nb. fruits éch.</th><th className="p-2 font-bold" title="Nombre total de fruits sur l'arbre (calculé)">Total Fruits/Arbre</th><th className="p-2">Fruits au sol</th><th className="p-2">Indice Fruct.</th><th className="p-2"></th></tr></thead>
                                    <tbody>
                                    {editingEval.treeEvaluations?.map((tree, index) => (
                                        <tr key={tree.id} className="border-t">
                                            <td className="p-2 font-semibold">{index + 1}</td>
                                            <td><input type="number" value={tree.circumference || ''} onChange={(e) => handleTreeDataChange(index, 'circumference', e.target.valueAsNumber)} className="w-20 input-field-sm"/></td>
                                            <td><input type="number" value={tree.height || ''} onChange={(e) => handleTreeDataChange(index, 'height', e.target.valueAsNumber)} className="w-16 input-field-sm"/></td>
                                            <td><input type="number" value={tree.totalFructiferousBranches || ''} onChange={(e) => handleTreeDataChange(index, 'totalFructiferousBranches', e.target.valueAsNumber)} className="w-20 input-field-sm"/></td>
                                            <td><input type="number" value={tree.sampledBranches || ''} onChange={(e) => handleTreeDataChange(index, 'sampledBranches', e.target.valueAsNumber)} className="w-20 input-field-sm"/></td>
                                            <td><input type="number" value={tree.fruitsOnSampledBranches || ''} onChange={(e) => handleTreeDataChange(index, 'fruitsOnSampledBranches', e.target.valueAsNumber)} className="w-20 input-field-sm"/></td>
                                            <td className="p-2 font-bold text-rose-700 bg-rose-50 text-center">{tree.totalFruitsOnTree || 0}</td>
                                            <td><select value={tree.fruitsOnGround} onChange={(e) => handleTreeDataChange(index, 'fruitsOnGround', parseInt(e.target.value))} className="input-field-sm w-full"><option disabled>Select...</option>{fruitsOnGroundOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></td>
                                            <td><select value={tree.fructificationIndex} onChange={(e) => handleTreeDataChange(index, 'fructificationIndex', parseInt(e.target.value))} className="input-field-sm w-full"><option disabled>Select...</option>{fructificationOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></td>
                                            <td><button onClick={() => removeTreeRow(tree.id)} className="text-red-500 hover:text-red-700 p-1"><TrashIcon size={4} /></button></td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                            <button onClick={addTreeRow} className="mt-4 px-3 py-1.5 text-sm bg-rose-100 text-rose-800 rounded-md hover:bg-rose-200">+ Ajouter un arbre</button>
                         </fieldset>
                        <div className="flex justify-end space-x-3 pt-4"><button onClick={handleCloseEvalForm} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-md hover:bg-slate-300">Annuler</button><button onClick={handleSaveEvaluation} className="px-4 py-2 bg-rose-600 text-white rounded-md hover:bg-rose-700">Sauvegarder la Fiche</button></div>
                    </div>
                </Modal>
            )}
        </div>
    );
};

// --- ICONS ---
const PencilIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>);
const TrashIcon: React.FC<{ size?: number }> = ({ size = 5 }) => (<svg xmlns="http://www.w3.org/2000/svg" className={`h-${size} w-${size}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>);
const FicheIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M9 2a2 2 0 00-2 2v8a2 2 0 002 2h2a2 2 0 002-2V4a2 2 0 00-2-2H9z" /><path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2H4zm2 10a1 1 0 001 1h6a1 1 0 100-2H7a1 1 0 00-1 1z" clipRule="evenodd" /></svg>);


export default EvaluationProgram;