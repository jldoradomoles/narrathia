import { render, screen } from '@testing-library/react-native';
import { CHALLENGE_IMAGES, ChallengeArt, NarraCoin } from '@/components/art/ChallengeArt';

describe('ChallengeArt', () => {
  it('has a picture for the «Para todos», «Lectores expertos» and «Club de lectura» challenges', () => {
    expect(Object.keys(CHALLENGE_IMAGES).sort()).toEqual(
      ['books', 'chat', 'clapper', 'club', 'compass', 'globe', 'laurel', 'pages', 'quill', 'stack'],
    );
  });

  it('draws those challenges with their picture', async () => {
    await render(<ChallengeArt art="globe" />);
    expect(screen.getByTestId('challenge-art-image')).toBeTruthy();
  });

  it('draws an unknown challenge with the fallback drawing', async () => {
    await render(<ChallengeArt art="unknown" />);
    expect(screen.queryByTestId('challenge-art-image')).toBeNull();
  });
});

describe('NarraCoin', () => {
  it('shows the coin of each tier, gold by default', async () => {
    await render(
      <>
        <NarraCoin />
        <NarraCoin tier="plata" />
        <NarraCoin tier="bronce" />
      </>,
    );
    expect(screen.getByTestId('narra-coin-oro')).toBeTruthy();
    expect(screen.getByTestId('narra-coin-plata')).toBeTruthy();
    expect(screen.getByTestId('narra-coin-bronce')).toBeTruthy();
  });
});
