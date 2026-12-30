import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { getTurfDetailPath } from '../../lib/turfConfig';

const AllTurfs: React.FC = () => {
    const target = getTurfDetailPath();

    useEffect(() => {
        // Single-turf platform: redirect any legacy /all-turfs visits to ANT Turf
    }, []);

    return <Navigate to={target} replace />;
};

export default AllTurfs;
