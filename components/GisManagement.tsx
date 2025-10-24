

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import type { MockData, GisLayer, NotificationType } from '../types';
import Card from './shared/Card';
import { MapContainer, TileLayer, GeoJSON, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import Spinner from './shared/Spinner';
// FIX: Imported `updateItem` to handle visibility updates.
import { addItem, deleteItem, updateItem } from '../services/apiService';

interface GisManagementProps {
    data: MockData;
    reloadData: () => Promise<void>;
    showNotification: (notification: NotificationType) => void;
}

// Map component to handle bounds fitting
const MapEffects: React.FC<{ bounds: L.LatLngBounds | null }> = ({ bounds }) => {
    const map = useMap();
    useEffect(() => {
        if (bounds && bounds.isValid()) {
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }, [bounds, map]);
    return null;
};


const GisManagement: React.FC<GisManagementProps> = ({ data, reloadData, showNotification }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [parsingLayers, setParsingLayers] = useState<string[]>([]);
    const [boundsToFit, setBoundsToFit] = useState<L.LatLngBounds | null>(null);
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
      setIsClient(true);
    }, []);

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault(); e.stopPropagation(); setIsDragging(true);
    };
    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault(); e.stopPropagation(); setIsDragging(false);
    };
    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault(); e.stopPropagation();
    };

    const parseFiles = useCallback(async (files: FileList) => {
        const fileGroups = Array.from(files).reduce((acc, file) => {
            const baseName = file.name.substring(0, file.name.lastIndexOf('.')).toLowerCase();
            if (!acc[baseName]) acc[baseName] = [];
            acc[baseName].push(file);
            return acc;
        }, {} as Record<string, File[]>);

        for (const fileGroup of Object.values(fileGroups)) {
            const mainFile = fileGroup.find(f => ['.shp', '.kmz', '.kml', '.geojson', '.json'].some(ext => f.name.toLowerCase().endsWith(ext)));
            if (!mainFile) continue;

            const tempId = `gis-temp-${Date.now()}-${Math.random()}`;
            setParsingLayers(prev => [...prev, tempId]);

            try {
                const ext = mainFile.name.split('.').pop()!.toLowerCase();
                let format: GisLayer['format'] | null = null;
                let geoJSON = null;

                 if (ext === 'shp') {
                    format = 'SHP';
                    const shp = await import('shpjs');
                    const { ZipWriter, BlobReader, Uint8ArrayWriter } = await import('@zip.js/zip.js');
                    
                    const zipWriter = new ZipWriter(new Uint8ArrayWriter());
                    for (const file of fileGroup) {
                        await zipWriter.add(file.name, new BlobReader(file));
                    }
                    const zipUint8Array = await zipWriter.close();
                    
                    geoJSON = await shp.parseZip(zipUint8Array.buffer);

                } else if (ext === 'kmz') {
                    format = 'KMZ';
                    const { ZipReader, BlobReader, TextWriter } = await import('@zip.js/zip.js');
                    const { kml } = await import('@tmcw/togeojson');
                    const zipReader = new ZipReader(new BlobReader(mainFile));
                    const entries = await zipReader.getEntries();
                    const kmlEntry = entries.find(e => e.filename.toLowerCase().endsWith('.kml'));
                    if (!kmlEntry || kmlEntry.directory) throw new Error('Aucun fichier KML trouvé dans l\'archive KMZ.');
                    const kmlText = await (kmlEntry as any).getData(new TextWriter());
                    const kmlDom = new DOMParser().parseFromString(kmlText, 'text/xml');
                    geoJSON = kml(kmlDom);
                    await zipReader.close();
                } else if (ext === 'kml') {
                    format = 'KML';
                    const { kml } = await import('@tmcw/togeojson');
                    const kmlText = await mainFile.text();
                    const kmlDom = new DOMParser().parseFromString(kmlText, 'text/xml');
                    geoJSON = kml(kmlDom);
                } else if (ext === 'geojson' || ext === 'json') {
                    format = 'GeoJSON';
                    geoJSON = JSON.parse(await mainFile.text());
                }

                if (format && geoJSON) {
                    // FIX: Changed Omit<GisLayer, 'id'> to GisLayer to allow setting the id property.
                    const newLayer: GisLayer = {
                        id: `gis-${Date.now()}-${Math.random().toString(16).slice(2)}`,
                        name: mainFile.name,
                        format,
                        importDate: new Date().toISOString().split('T')[0],
                        fileSize: Math.round(fileGroup.reduce((sum, f) => sum + f.size, 0) / 1024),
                        geoJSON,
                        isVisible: false,
                    };
                    await addItem('gisLayers', newLayer);
                    await reloadData();
                    showNotification({ message: `Couche '${mainFile.name}' importée avec succès.`, type: 'success' });
                }

            } catch (error) {
                console.error("File parsing error:", error);
                showNotification({ message: `Erreur lors de l'import de ${mainFile.name}.`, type: 'error' });
            } finally {
                 setParsingLayers(prev => prev.filter(id => id !== tempId));
            }
        }
    }, [reloadData, showNotification]);
    

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault(); e.stopPropagation(); setIsDragging(false);
        if (e.dataTransfer.files?.length) parseFiles(e.dataTransfer.files);
    }, [parseFiles]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.length) parseFiles(e.target.files);
        e.target.value = ''; // Reset input
    };

    const handleDeleteLayer = async (id: string) => {
        if (window.confirm('Êtes-vous sûr de vouloir supprimer cette couche ?')) {
             try {
                await deleteItem('gisLayers', id);
                await reloadData();
                showNotification({ message: 'Couche supprimée.', type: 'info' });
             } catch(error) {
                 console.error("Failed to delete layer", error);
                 showNotification({ message: 'Erreur lors de la suppression de la couche.', type: 'error' });
             }
        }
    };
    
    const toggleVisibility = (id: string) => {
        // This is a local state change, no need to call Supabase unless we want to persist visibility
        const newLayers = data.gisLayers.map(l => l.id === id ? { ...l, isVisible: !l.isVisible } : l);
        // setData({ ...data, gisLayers: newLayers }); // To avoid a full reload for just a toggle
        
        // Let's call the DB to persist visibility state.
        const layerToUpdate = newLayers.find(l => l.id === id);
        if (layerToUpdate) {
            updateItem('gisLayers', id, { isVisible: layerToUpdate.isVisible })
                .then(() => reloadData()) // reload to be sure
                .catch(err => {
                    console.error("Failed to update visibility", err);
                    showNotification({ type: 'error', message: "Impossible de changer la visibilité."});
                });
        }
    };

    const sortedLayers = useMemo(() => 
        [...data.gisLayers].sort((a, b) => new Date(b.importDate).getTime() - new Date(a.importDate).getTime())
    , [data.gisLayers]);

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-800">Gestion et Visualisation SIG</h1>
             <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-10rem)]">
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <Card>
                        <h2 className="text-xl font-semibold text-slate-700 mb-4">Importer une Couche</h2>
                        <div 
                            onDragEnter={handleDragEnter} onDragLeave={handleDragLeave} onDragOver={handleDragOver} onDrop={handleDrop}
                            className={`relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${isDragging ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 hover:border-emerald-400'}`}
                            onClick={() => document.getElementById('file-upload-input')?.click()}
                        >
                            <input type="file" id="file-upload-input" multiple className="hidden" onChange={handleFileSelect} accept=".shp,.shx,.dbf,.prj,.cpg,.kmz,.kml,.geojson,.json"/>
                             <div className="flex flex-col items-center">
                                <UploadIcon className="w-10 h-10 text-slate-400 mb-2" />
                                <p className="text-slate-600 font-semibold">Glissez-déposez vos fichiers</p>
                                <p className="text-sm text-slate-500 mt-1">ou cliquez pour sélectionner</p>
                                <p className="text-xs text-slate-400 mt-3">SHP (complet), KMZ, KML, GeoJSON</p>
                            </div>
                        </div>
                    </Card>
                    <Card className="flex-grow flex flex-col">
                        <h2 className="text-xl font-semibold text-slate-700 mb-4">Couches Importées</h2>
                        <div className="flex-grow overflow-y-auto -mr-4 pr-4">
                            {parsingLayers.length > 0 && (
                                <div className="flex items-center justify-center p-4 text-slate-500">
                                    <Spinner />
                                    <span className="ml-2">Analyse des fichiers...</span>
                                </div>
                            )}
                            {sortedLayers.length > 0 ? (
                                <ul className="space-y-3">
                                    {sortedLayers.map(layer => (
                                         <li key={layer.id} className="p-3 bg-slate-50 rounded-lg flex items-center justify-between gap-2">
                                            <div className="flex items-center min-w-0">
                                                <LayerIcon format={layer.format} />
                                                <div className="ml-3 min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 truncate" title={layer.name}>{layer.name}</p>
                                                    <p className="text-xs text-slate-500">{layer.format} - {layer.fileSize} KB</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center flex-shrink-0">
                                                <button onClick={() => toggleVisibility(layer.id)} className={`p-1 rounded-full hover:bg-slate-200 ${layer.isVisible ? 'text-emerald-500' : 'text-slate-400'}`} title={layer.isVisible ? 'Cacher' : 'Afficher'}>
                                                    {layer.isVisible ? <EyeIcon /> : <EyeOffIcon />}
                                                </button>
                                                <button onClick={() => handleDeleteLayer(layer.id)} className="p-1 rounded-full text-slate-400 hover:bg-slate-200 hover:text-red-600" title="Supprimer">
                                                    <TrashIcon />
                                                </button>
                                            </div>
                                         </li>
                                    ))}
                                </ul>
                            ) : (
                                <div className="text-center py-10 text-slate-500">
                                    <p>Aucune couche importée.</p>
                                </div>
                            )}
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-2 h-full rounded-xl shadow-md overflow-hidden">
                    {isClient ? (
                        <MapContainer center={[31.7917, -7.0926]} zoom={6} scrollWheelZoom={true} className="h-full w-full">
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            {sortedLayers.map(layer => 
                                layer.isVisible && layer.geoJSON && (
                                    <GeoJSON key={layer.id} data={layer.geoJSON}>
                                        <Popup>{layer.name}</Popup>
                                    </GeoJSON>
                                )
                            )}
                            <MapEffects bounds={boundsToFit} />
                        </MapContainer>
                    ) : (
                        <div className="w-full h-full bg-slate-200 flex items-center justify-center">
                            <Spinner />
                            <p className="ml-4 text-slate-600">Chargement de la carte...</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- ICONS ---
const UploadIcon: React.FC<{className?: string}> = ({className}) => (<svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>);
const LayerIcon: React.FC<{format: GisLayer['format']}> = ({format}) => {
    const iconColor = {
        'SHP': 'text-blue-500',
        'KMZ': 'text-red-500',
        'KML': 'text-orange-500',
        'GeoJSON': 'text-green-500'
    }[format];
    // FIX: Repaired truncated SVG path.
    return <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 flex-shrink-0 ${iconColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>;
};
// FIX: Added definitions for EyeIcon, EyeOffIcon, and TrashIcon which were used but not defined.
const EyeIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C3.732 4.943 9.522 4.458 10 4.5c.478.042 6.268.443 9.542 5.5.271.436.271 1.014 0 1.45-3.274 5.057-9.064 5.458-9.542 5.5c-.478-.042-6.268-.443-9.542-5.5a1.25 1.25 0 010-1.45zM10 15a5 5 0 100-10 5 5 0 000 10z" clipRule="evenodd" /></svg>);
const EyeOffIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.523l8.367 8.367zM10 15a5 5 0 100-10 5 5 0 000 10zm-9.542-5c.271-.436.586-.85.93-1.229l12.395 12.395a10.02 10.02 0 01-1.23.93C9.064 17.458 3.274 17.057.458 12c-.271-.436-.271-1.014 0-1.45zm16.793-1.414A1 1 0 0118 6.5l-2.793 2.793a4.99 4.99 0 00-4.321-4.321L8.5 2.186a1 1 0 011.414-1.414l8.829 8.829zM19.542 10c-.271.436-.586.85-.93 1.229L6.217-1.124A9.955 9.955 0 0110 2.5c.478.042 6.268.443 9.542 5.5.271.436.271 1.014 0 1.45z" clipRule="evenodd" /></svg>);
const TrashIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>);

// FIX: Added default export for the component.
export default GisManagement;