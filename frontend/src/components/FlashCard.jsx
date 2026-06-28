export default function FlashCard({ card }) {
  return (
    <div className="flashcard">
      <div className="flashcard-front">{card?.front || 'Front'}</div>
      <div className="flashcard-back">{card?.back || 'Back'}</div>
    </div>
  );
}
