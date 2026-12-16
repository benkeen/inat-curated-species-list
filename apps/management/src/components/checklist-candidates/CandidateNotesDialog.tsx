import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useCandidateNotes } from './hooks/useCandidateNotes';

type Props = {
  taxonId: string;
  name: string;
  onClose: () => void;
  onSaved: () => void;
};

export const CandidateNotesDialog = ({ taxonId, name, onClose, onSaved }: Props) => {
  const { notes, loading, saving, error, load, save } = useCandidateNotes(taxonId);
  const [text, setText] = useState('');

  const handleSave = async () => {
    if (await save(text)) {
      setText('');
      onSaved();
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth aria-labelledby="candidate-notes-title">
      <DialogTitle id="candidate-notes-title">Notes: {name}</DialogTitle>
      <DialogContent>
        {loading && <LinearProgress />}
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
        {!loading && error && !notes && (
          <Button onClick={() => void load()}>Retry</Button>
        )}
        {!loading && notes && (
          <>
            {notes.length === 0 ? (
              <Typography variant="body2" sx={{ mt: 1 }}>No notes yet.</Typography>
            ) : (
              <Box sx={{ maxHeight: 240, overflowY: 'auto', mt: 1 }}>
                {notes.map((note, index) => (
                  <Box key={`${note.createdAt}-${index}`} sx={{ mb: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(note.createdAt).toLocaleString()}
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {note.text}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
            <TextField
              label="Add a note"
              multiline
              minRows={3}
              fullWidth
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={saving}
              slotProps={{ htmlInput: { maxLength: 10000 } }}
              sx={{ mt: 2 }}
            />
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Close</Button>
        <Button variant="contained" onClick={() => void handleSave()} disabled={loading || saving || !notes || !text.trim()}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
